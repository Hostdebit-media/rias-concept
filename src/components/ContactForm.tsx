import React, { useEffect, useRef, useState } from 'react';
import { AlertCircle, CheckCircle2, Mail, MessageCircle, Phone, Send } from 'lucide-react';
import { COMPANY } from '../data/site';
import { trackEvent } from '../lib/analytics';

export interface ContactPrefill {
  service?: string;
  message?: string;
}

interface ContactFormProps {
  prefill?: ContactPrefill | null;
}

type SubmitState =
  | { kind: 'idle' }
  | { kind: 'submitting' }
  | { kind: 'success'; message: string }
  | { kind: 'not_configured'; message: string }
  | { kind: 'error'; message: string };

const SERVICE_CHOICES = [
  'Marquage au sol industriel',
  'Signalétique industrielle et professionnelle',
  'Plans de circulation et organisation des flux',
  'Démarche globale (plan, marquage et signalétique)',
  'Autre demande d’information',
];

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const TURNSTILE_SITE_KEY = '0x4AAAAAAG6hTx-ptXRMcBqd';

export const ContactForm: React.FC<ContactFormProps> = ({ prefill }) => {
  const [name, setName] = useState('');
  const [company, setCompany] = useState('');
  const [role, setRole] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [city, setCity] = useState('');
  const [service, setService] = useState(SERVICE_CHOICES[0]);
  const [message, setMessage] = useState('');
  const [consent, setConsent] = useState(false);
  const [honeypot, setHoneypot] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitState, setSubmitState] = useState<SubmitState>({ kind: 'idle' });
  const [started, setStarted] = useState(false);
  const errorSummaryRef = useRef<HTMLDivElement>(null);
  const statusRegionRef = useRef<HTMLDivElement>(null);
  const turnstileContainerRef = useRef<HTMLDivElement>(null);
  const turnstileWidgetIdRef = useRef<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState('');
  const [turnstileError, setTurnstileError] = useState('');

  useEffect(() => {
    const renderWidget = () => {
      if (!window.turnstile || !turnstileContainerRef.current || turnstileWidgetIdRef.current) return;
      turnstileWidgetIdRef.current = window.turnstile.render(turnstileContainerRef.current, {
        sitekey: TURNSTILE_SITE_KEY,
        theme: 'light',
        size: 'flexible',
        action: 'contact_form',
        callback: (token) => {
          setTurnstileToken(token);
          setTurnstileError('');
        },
        'expired-callback': () => {
          setTurnstileToken('');
          setTurnstileError('La vérification a expiré. Veuillez la renouveler.');
        },
        'error-callback': () => {
          setTurnstileToken('');
          setTurnstileError('La vérification de sécurité est momentanément indisponible.');
        },
      });
    };

    let script = document.querySelector<HTMLScriptElement>('script[data-rias-turnstile]');
    if (!script) {
      script = document.createElement('script');
      script.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&hl=fr';
      script.async = true;
      script.defer = true;
      script.dataset.riasTurnstile = 'true';
      script.addEventListener('load', renderWidget);
      document.head.appendChild(script);
    } else {
      script.addEventListener('load', renderWidget);
      if (window.turnstile) renderWidget();
    }

    return () => {
      script?.removeEventListener('load', renderWidget);
      if (turnstileWidgetIdRef.current && window.turnstile) {
        window.turnstile.remove(turnstileWidgetIdRef.current);
        turnstileWidgetIdRef.current = null;
      }
    };
  }, []);

  useEffect(() => {
    if (prefill?.service) {
      setService(prefill.service);
    }
    if (prefill?.message) {
      setMessage(prefill.message);
    }
  }, [prefill]);

  const markFormStarted = () => {
    if (!started) {
      setStarted(true);
      trackEvent('form_start', { form_id: 'contact_b2b' }, 'contact_form_start');
    }
  };

  const buildMailtoHref = () => {
    const subject = encodeURIComponent(`Demande d’étude — ${service} (${company || name || 'RIAS Concept'})`);
    const body = encodeURIComponent(
      [
        `Nom : ${name}`,
        `Société : ${company}`,
        role ? `Fonction : ${role}` : '',
        `E-mail : ${email}`,
        phone ? `Téléphone : ${phone}` : '',
        city ? `Ville / zone : ${city}` : '',
        `Service souhaité : ${service}`,
        '',
        message || 'Bonjour, je souhaite échanger sur un projet d’organisation industrielle.',
      ]
        .filter(Boolean)
        .join('\n')
    );
    return `mailto:${COMPANY.email}?subject=${subject}&body=${body}`;
  };

  const validate = () => {
    const nextErrors: Record<string, string> = {};
    if (name.trim().length < 2) nextErrors.name = 'Veuillez indiquer votre nom complet.';
    if (company.trim().length < 2) nextErrors.company = 'Veuillez indiquer le nom de votre société.';
    if (!EMAIL_RE.test(email.trim())) nextErrors.email = 'Veuillez saisir une adresse e-mail professionnelle valide.';
    if (!consent) nextErrors.consent = 'Veuillez confirmer votre accord pour le traitement de votre demande.';
    if (!turnstileToken) nextErrors.turnstile = 'Veuillez terminer la vérification de sécurité Cloudflare.';
    setTurnstileError(nextErrors.turnstile || '');
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitState({ kind: 'idle' });
    if (!validate()) {
      trackEvent('form_error', { form_id: 'contact_b2b', error_type: 'client_validation' });
      window.requestAnimationFrame(() => errorSummaryRef.current?.focus());
      return;
    }

    setSubmitState({ kind: 'submitting' });
    try {
      const response = await fetch('/api/contact', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Accept: 'application/json',
        },
        body: JSON.stringify({
          name: name.trim(),
          company: company.trim(),
          role: role.trim(),
          email: email.trim(),
          phone: phone.trim(),
          city: city.trim(),
          service,
          message: message.trim(),
          consent,
          website_url: honeypot,
          turnstileToken,
        }),
      });

      const contentType = (response.headers.get('content-type') || '').toLowerCase();
      const isJson = contentType.includes('application/json');

      // Treat SPA HTML fallbacks (e.g., 200 text/html) or 405/503 as API unavailability
      if (!isJson || response.status === 404 || response.status === 405) {
        trackEvent('form_error', { form_id: 'contact_b2b', error_type: 'api_unavailable' });
        setSubmitState({
          kind: 'not_configured',
          message:
            'Le service d’envoi automatique est temporairement indisponible. Vos informations ont été conservées : utilisez l’un des canaux directs ci-dessous pour transmettre immédiatement votre demande préremplie.',
        });
        window.requestAnimationFrame(() => statusRegionRef.current?.focus());
        return;
      }

      const raw: unknown = await response.json().catch(() => null);
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        trackEvent('form_error', { form_id: 'contact_b2b', error_type: 'invalid_json_response' });
        setSubmitState({
          kind: 'not_configured',
          message:
            'La réponse du serveur d’envoi n’a pas pu être vérifiée. Vos informations ont été conservées : merci d’utiliser les contacts directs ci-dessous.',
        });
        window.requestAnimationFrame(() => statusRegionRef.current?.focus());
        return;
      }

      const data = raw as {
        success?: boolean;
        accepted?: boolean;
        code?: string;
        message?: string;
        error?: string;
      };

      // Never show success unless the backend explicitly confirms accepted: true
      if (response.ok && data.success === true && data.accepted === true) {
        trackEvent('form_submit', { form_id: 'contact_b2b', service_interest: service });
        setSubmitState({
          kind: 'success',
          message:
            data.message ||
            'Votre demande a bien été transmise à notre équipe. Nous vous recontacterons prochainement.',
        });
        setName('');
        setCompany('');
        setRole('');
        setEmail('');
        setPhone('');
        setCity('');
        setMessage('');
        setConsent(false);
        setHoneypot('');
        setErrors({});
        window.requestAnimationFrame(() => statusRegionRef.current?.focus());
        return;
      }

      // Honeypot or ambiguous 200 without accepted: true must never claim confirmed delivery
      if (response.ok && data.success === true && data.accepted !== true) {
        setSubmitState({
          kind: 'error',
          message:
            'La demande n’a pas pu être confirmée automatiquement. Vos informations ont été conservées : vous pouvez réessayer ou utiliser un contact direct.',
        });
        window.requestAnimationFrame(() => statusRegionRef.current?.focus());
        return;
      }

      if (response.status === 503 || data.code === 'DELIVERY_NOT_CONFIGURED') {
        trackEvent('form_error', { form_id: 'contact_b2b', error_type: 'delivery_not_configured' });
        setSubmitState({
          kind: 'not_configured',
          message:
            data.error ||
            data.message ||
            'L’envoi automatique depuis ce formulaire n’est pas encore activé. Vos informations ont été conservées : transmettez immédiatement votre message prérempli par e-mail, téléphone ou WhatsApp.',
        });
        window.requestAnimationFrame(() => statusRegionRef.current?.focus());
        return;
      }

      trackEvent('form_error', {
        form_id: 'contact_b2b',
        error_type: data.code || `http_${response.status}`,
      });
      setSubmitState({
        kind: 'error',
        message:
          data.error ||
          data.message ||
          'Une erreur est survenue lors de l’envoi. Vos informations ont été conservées : merci de réessayer ou d’utiliser un contact direct.',
      });
      window.requestAnimationFrame(() => statusRegionRef.current?.focus());
    } catch {
      trackEvent('form_error', { form_id: 'contact_b2b', error_type: 'network_error' });
      setSubmitState({
        kind: 'not_configured',
        message:
          'Le service d’envoi n’est pas accessible depuis cet environnement. Vos informations ont été conservées : utilisez les boutons directs ci-dessous pour transmettre votre demande préremplie.',
      });
      window.requestAnimationFrame(() => statusRegionRef.current?.focus());
    } finally {
      if (turnstileWidgetIdRef.current && window.turnstile) {
        window.turnstile.reset(turnstileWidgetIdRef.current);
      }
      setTurnstileToken('');
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      noValidate
      className="rounded-2xl border border-[#142737]/12 bg-[#FFFFFF] p-6 sm:p-8 lg:p-10"
      aria-label="Formulaire de demande d’étude ou de devis"
    >
      <div className="mb-7">
        <h2 className="font-['Manrope'] text-2xl font-bold tracking-tight text-[#142737]">
          Décrire votre projet
        </h2>
        <p className="mt-2 text-sm text-[#142737]/75">
          Les champs marqués d’un astérisque (*) sont obligatoires.
        </p>
      </div>

      {Object.values(errors).some(Boolean) && (
        <div
          ref={errorSummaryRef}
          tabIndex={-1}
          role="alert"
          className="mb-6 rounded-xl border border-[#A64A1D]/40 bg-[#A64A1D]/8 p-4 text-sm text-[#142737] outline-none"
        >
          <p className="font-semibold">Veuillez corriger les champs suivants :</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs">
            {Object.entries(errors)
              .filter(([, msg]) => Boolean(msg))
              .map(([field, msg]) => (
                <li key={field}>{msg}</li>
              ))}
          </ul>
        </div>
      )}

      {/* Honeypot anti-spam field */}
      <div aria-hidden="true" className="hidden">
        <label htmlFor="website_url">Ne pas remplir ce champ</label>
        <input
          id="website_url"
          name="website_url"
          type="text"
          tabIndex={-1}
          autoComplete="off"
          value={honeypot}
          onChange={(e) => setHoneypot(e.target.value)}
        />
      </div>

      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="contact-name" className="block text-sm font-medium text-[#142737]">
            Nom et prénom *
          </label>
          <input
            id="contact-name"
            name="name"
            type="text"
            required
            autoComplete="name"
            aria-invalid={Boolean(errors.name)}
            aria-describedby={errors.name ? 'contact-name-error' : undefined}
            value={name}
            onFocus={markFormStarted}
            onChange={(e) => {
              setName(e.target.value);
              if (errors.name) setErrors((prev) => ({ ...prev, name: '' }));
            }}
            className={`mt-1.5 w-full rounded-lg border bg-[#F7F6F1]/50 px-3.5 py-2.5 text-sm text-[#142737] focus:border-[#A64A1D] focus:outline-none ${
              errors.name ? 'border-[#A64A1D]' : 'border-[#142737]/20'
            }`}
          />
          {errors.name && (
            <p id="contact-name-error" role="alert" className="mt-1 text-xs font-medium text-[#A64A1D]">
              {errors.name}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="contact-company" className="block text-sm font-medium text-[#142737]">
            Société *
          </label>
          <input
            id="contact-company"
            name="company"
            type="text"
            required
            autoComplete="organization"
            aria-invalid={Boolean(errors.company)}
            aria-describedby={errors.company ? 'contact-company-error' : undefined}
            value={company}
            onFocus={markFormStarted}
            onChange={(e) => {
              setCompany(e.target.value);
              if (errors.company) setErrors((prev) => ({ ...prev, company: '' }));
            }}
            className={`mt-1.5 w-full rounded-lg border bg-[#F7F6F1]/50 px-3.5 py-2.5 text-sm text-[#142737] focus:border-[#A64A1D] focus:outline-none ${
              errors.company ? 'border-[#A64A1D]' : 'border-[#142737]/20'
            }`}
          />
          {errors.company && (
            <p id="contact-company-error" role="alert" className="mt-1 text-xs font-medium text-[#A64A1D]">
              {errors.company}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="contact-role" className="block text-sm font-medium text-[#142737]">
            Fonction (optionnel)
          </label>
          <input
            id="contact-role"
            name="role"
            type="text"
            autoComplete="organization-title"
            placeholder="Ex. : Responsable HSE"
            value={role}
            onFocus={markFormStarted}
            onChange={(e) => setRole(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#142737]/20 bg-[#F7F6F1]/50 px-3.5 py-2.5 text-sm text-[#142737] placeholder:text-[#142737]/60 focus:border-[#A64A1D] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="contact-email" className="block text-sm font-medium text-[#142737]">
            E-mail professionnel *
          </label>
          <input
            id="contact-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? 'contact-email-error' : undefined}
            value={email}
            onFocus={markFormStarted}
            onChange={(e) => {
              setEmail(e.target.value);
              if (errors.email) setErrors((prev) => ({ ...prev, email: '' }));
            }}
            className={`mt-1.5 w-full rounded-lg border bg-[#F7F6F1]/50 px-3.5 py-2.5 text-sm text-[#142737] focus:border-[#A64A1D] focus:outline-none ${
              errors.email ? 'border-[#A64A1D]' : 'border-[#142737]/20'
            }`}
          />
          {errors.email && (
            <p id="contact-email-error" role="alert" className="mt-1 text-xs font-medium text-[#A64A1D]">
              {errors.email}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="contact-phone" className="block text-sm font-medium text-[#142737]">
            Téléphone (optionnel)
          </label>
          <input
            id="contact-phone"
            name="phone"
            type="tel"
            autoComplete="tel"
            value={phone}
            onFocus={markFormStarted}
            onChange={(e) => setPhone(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#142737]/20 bg-[#F7F6F1]/50 px-3.5 py-2.5 text-sm text-[#142737] focus:border-[#A64A1D] focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="contact-city" className="block text-sm font-medium text-[#142737]">
            Ville / zone industrielle (optionnel)
          </label>
          <input
            id="contact-city"
            name="city"
            type="text"
            placeholder="Ex. : Casablanca"
            value={city}
            onFocus={markFormStarted}
            onChange={(e) => setCity(e.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#142737]/20 bg-[#F7F6F1]/50 px-3.5 py-2.5 text-sm text-[#142737] placeholder:text-[#142737]/60 focus:border-[#A64A1D] focus:outline-none"
          />
        </div>
      </div>

      <div className="mt-5">
        <label htmlFor="contact-service" className="block text-sm font-medium text-[#142737]">
          Expertise concernée
        </label>
        <select
          id="contact-service"
          name="service"
          value={service}
          onFocus={markFormStarted}
          onChange={(e) => setService(e.target.value)}
          className="mt-1.5 w-full rounded-lg border border-[#142737]/20 bg-[#F7F6F1]/50 px-3.5 py-2.5 text-sm text-[#142737] focus:border-[#A64A1D] focus:outline-none"
        >
          {SERVICE_CHOICES.map((choice) => (
            <option key={choice} value={choice}>
              {choice}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-5">
        <label htmlFor="contact-message" className="block text-sm font-medium text-[#142737]">
          Contexte et précisions (surface, type de site, besoin)
        </label>
        <textarea
          id="contact-message"
          name="message"
          rows={5}
          value={message}
          onFocus={markFormStarted}
          onChange={(e) => setMessage(e.target.value)}
          placeholder="Site, zones et besoin à traiter..."
          className="mt-1.5 w-full rounded-lg border border-[#142737]/20 bg-[#F7F6F1]/50 px-3.5 py-2.5 text-sm leading-relaxed text-[#142737] placeholder:text-[#142737]/60 focus:border-[#A64A1D] focus:outline-none"
        />
      </div>

      <div className="mt-5">
        <div className="flex items-start gap-3">
          <input
            id="contact-consent"
            name="consent"
            type="checkbox"
            checked={consent}
            aria-invalid={Boolean(errors.consent)}
            aria-describedby={errors.consent ? 'contact-consent-error' : undefined}
            onChange={(e) => {
              markFormStarted();
              setConsent(e.target.checked);
              if (errors.consent) setErrors((prev) => ({ ...prev, consent: '' }));
            }}
            className="mt-1 h-4 w-4 rounded border-[#142737]/30 accent-[#142737]"
          />
          <label htmlFor="contact-consent" className="text-xs leading-relaxed text-[#142737]/80">
            J’accepte que les informations saisies soient utilisées par {COMPANY.brandName} pour
            traiter ma demande de contact. Consultez notre{' '}
            <a
              href="/confidentialite/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-medium text-[#A64A1D] underline underline-offset-2 hover:text-[#142737]"
            >
              politique de confidentialité
            </a>
            . *
          </label>
        </div>
        {errors.consent && (
          <p id="contact-consent-error" role="alert" className="mt-1.5 text-xs font-medium text-[#A64A1D]">
            {errors.consent}
          </p>
        )}
      </div>

      <div className="mt-5">
        <p className="mb-2 text-sm font-medium text-[#142737]">Vérification de sécurité *</p>
        <div ref={turnstileContainerRef} aria-label="Vérification anti-robot Cloudflare" />
        {turnstileError && <p role="alert" className="mt-2 text-xs font-medium text-[#A64A1D]">{turnstileError}</p>}
      </div>

      <div ref={statusRegionRef} tabIndex={-1} aria-live="polite" className="outline-none">
        {submitState.kind === 'success' && (
          <div
            role="status"
            className="mt-6 flex items-start gap-3 rounded-xl border border-[#142737]/20 bg-[#EEECE5] p-4 text-sm text-[#142737]"
          >
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#142737]" aria-hidden="true" />
            <p>{submitState.message}</p>
          </div>
        )}

        {submitState.kind === 'not_configured' && (
          <div
            role="alert"
            className="mt-6 rounded-xl border border-[#A64A1D]/35 bg-[#A64A1D]/8 p-5 text-sm text-[#142737]"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#A64A1D]" aria-hidden="true" />
              <div>
                <p className="font-semibold text-[#142737]">Transmission directe recommandée</p>
                <p className="mt-1 leading-relaxed text-[#142737]/85">{submitState.message}</p>
              </div>
            </div>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <a
                href={buildMailtoHref()}
                onClick={() => trackEvent('email_click', { placement: 'form_fallback' })}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-[#142737] px-4 py-3 text-xs font-semibold text-[#F7F6F1] hover:bg-[#A64A1D]"
              >
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                Envoyer par e-mail prérempli
              </a>
              <a
                href={COMPANY.phoneHref}
                onClick={() => trackEvent('phone_click', { placement: 'form_fallback' })}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#142737]/25 bg-[#FFFFFF] px-4 py-3 text-xs font-semibold text-[#142737] hover:bg-[#EEECE5]"
              >
                <Phone className="h-3.5 w-3.5 text-[#A64A1D]" aria-hidden="true" />
                Appeler {COMPANY.phoneDisplay}
              </a>
              <a
                href={COMPANY.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackEvent('whatsapp_click', { placement: 'form_fallback' })}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-[#142737]/25 bg-[#FFFFFF] px-4 py-3 text-xs font-semibold text-[#142737] hover:bg-[#EEECE5]"
              >
                <MessageCircle className="h-3.5 w-3.5 text-[#A64A1D]" aria-hidden="true" />
                WhatsApp
              </a>
            </div>
          </div>
        )}

        {submitState.kind === 'error' && (
          <div
            role="alert"
            className="mt-6 rounded-xl border border-[#A64A1D]/40 bg-[#A64A1D]/10 p-4 text-sm text-[#142737]"
          >
            <div className="flex items-start gap-3">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[#A64A1D]" aria-hidden="true" />
              <p>{submitState.message}</p>
            </div>
            <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold">
              <a
                href={buildMailtoHref()}
                onClick={() => trackEvent('email_click', { placement: 'form_error_fallback' })}
                className="inline-flex min-h-11 items-center px-2 text-[#142737] underline underline-offset-2 hover:text-[#A64A1D]"
              >
                Envoyer par e-mail prérempli
              </a>
              <a
                href={COMPANY.phoneHref}
                onClick={() => trackEvent('phone_click', { placement: 'form_error_fallback' })}
                className="inline-flex min-h-11 items-center px-2 text-[#142737] underline underline-offset-2 hover:text-[#A64A1D]"
              >
                {COMPANY.phoneDisplay}
              </a>
              <a
                href={COMPANY.whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackEvent('whatsapp_click', { placement: 'form_error_fallback' })}
                className="inline-flex min-h-11 items-center px-2 text-[#142737] underline underline-offset-2 hover:text-[#A64A1D]"
              >
                WhatsApp
              </a>
            </div>
          </div>
        )}
      </div>

      <div className="mt-7 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <button
          type="submit"
          disabled={submitState.kind === 'submitting'}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-[#142737] px-6 py-3 text-sm font-semibold text-[#F7F6F1] transition-colors hover:bg-[#A64A1D] disabled:cursor-not-allowed disabled:opacity-60"
        >
          <Send className="h-4 w-4" aria-hidden="true" />
          {submitState.kind === 'submitting' ? 'Envoi en cours…' : 'Envoyer ma demande'}
        </button>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[#34434E]">
          <span className="font-medium">Ou directement :</span>
          <a href={`mailto:${COMPANY.email}`} onClick={() => trackEvent('email_click', { placement: 'form_inline' })} className="font-semibold underline underline-offset-2 hover:text-[#A64A1D]">{COMPANY.email}</a>
          <a href={COMPANY.phoneHref} onClick={() => trackEvent('phone_click', { placement: 'form_inline' })} className="font-semibold underline underline-offset-2 hover:text-[#A64A1D]">{COMPANY.phoneDisplay}</a>
          <a href={COMPANY.whatsappHref} target="_blank" rel="noopener noreferrer" onClick={() => trackEvent('whatsapp_click', { placement: 'form_inline' })} className="font-semibold underline underline-offset-2 hover:text-[#A64A1D]">WhatsApp</a>
        </div>
      </div>
    </form>
  );
};
