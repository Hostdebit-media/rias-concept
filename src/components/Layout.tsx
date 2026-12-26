import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  ChevronDown,
  Mail,
  MapPin,
  Menu,
  MessageCircle,
  Phone,
  X,
} from 'lucide-react';
import { COMPANY, CanonicalRoute, ROUTE_META, SERVICES } from '../data/site';
import { getAnalyticsConsent, initGTMIfConfigured, isGTMConfigured, setAnalyticsConsent, trackEvent } from '../lib/analytics';

interface LayoutProps {
  currentRoute: CanonicalRoute | null;
  onNavigate: (route: CanonicalRoute) => void;
  children: React.ReactNode;
}

const CONSENT_STORAGE_KEY = 'rias_analytics_consent';

const BrandMark: React.FC<{ inverted?: boolean }> = ({ inverted = false }) => (
  <svg
    width="30"
    height="30"
    viewBox="0 0 32 32"
    fill="none"
    aria-hidden="true"
    className="shrink-0"
  >
    <rect
      width="32"
      height="32"
      rx="6"
      fill={inverted ? '#F7F6F1' : '#142737'}
    />
    <path
      d="M7 22V10h6.8c2.7 0 4.4 1.4 4.4 3.7 0 1.6-.9 2.8-2.4 3.3L18.6 22h-3.1l-2.4-4.5H10V22H7Zm3-7h3.5c1.1 0 1.7-.5 1.7-1.4 0-.9-.6-1.4-1.7-1.4H10V15Z"
      fill={inverted ? '#142737' : '#F7F6F1'}
    />
    <rect x="21" y="10" width="4" height="12" fill="#D98148" />
  </svg>
);

export const Layout: React.FC<LayoutProps> = ({ currentRoute, onNavigate, children }) => {
  const [servicesOpen, setServicesOpen] = useState(false);
  const [showConsentBanner, setShowConsentBanner] = useState(false);
  const dropdownRef = useRef<HTMLDivElement>(null);
  const mobileMenuRef = useRef<HTMLDetailsElement>(null);

  useEffect(() => {
    if (!isGTMConfigured()) return;
    try {
      const saved = window.localStorage.getItem(CONSENT_STORAGE_KEY);
      if (saved !== 'granted' && saved !== 'denied') {
        setShowConsentBanner(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        const mobileMenu = mobileMenuRef.current;
        const wasMobileOpen = Boolean(mobileMenu?.open);
        if (mobileMenu) mobileMenu.open = false;
        setServicesOpen(false);
        if (wasMobileOpen) mobileMenu?.querySelector('summary')?.focus();
      }
    };
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (dropdownRef.current && !dropdownRef.current.contains(target)) setServicesOpen(false);
      const inPanel = document.getElementById('mobile-navigation')?.contains(target);
      if (mobileMenuRef.current?.open && !inPanel && !mobileMenuRef.current.contains(target)) {
      mobileMenuRef.current.open = false;
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  useEffect(() => {
    if (mobileMenuRef.current) mobileMenuRef.current.open = false;
    setServicesOpen(false);

    // Reinitialize GTM for returning visitors who previously granted consent.
    // This also records one page_view on initial load and each client-side route change.
    if (getAnalyticsConsent()) {
      initGTMIfConfigured();
      trackEvent('page_view', {
        page_type: currentRoute ? ROUTE_META[currentRoute].pageType : 'error',
        page_path: currentRoute || window.location.pathname,
        lang: 'fr-MA',
      });
    }
  }, [currentRoute]);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, route: CanonicalRoute) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    onNavigate(route);
  };

  const isServicesActive =
    currentRoute === '/expertises/' ||
    currentRoute === '/marquage-au-sol-industriel/' ||
    currentRoute === '/signaletique-industrielle/' ||
    currentRoute === '/plans-circulation-industrielle/';

  const handleConsent = (granted: boolean) => {
    setAnalyticsConsent(granted);
    if (granted) {
      trackEvent('page_view', {
        page_type: currentRoute ? ROUTE_META[currentRoute].pageType : 'error',
        page_path: currentRoute || window.location.pathname,
        lang: 'fr-MA',
      });
    }
    setShowConsentBanner(false);
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F7F6F1] text-[#111820]">
      <a
        href="#contenu"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[100] focus:rounded-lg focus:bg-[#142737] focus:px-4 focus:py-2.5 focus:text-sm focus:font-medium focus:text-[#F7F6F1]"
      >
        Aller au contenu principal
      </a>

      <header className="sticky top-0 z-50 border-b border-[#142737]/10 bg-[#F7F6F1]/95 backdrop-blur-md">
        <div className="mx-auto flex h-[76px] max-w-7xl items-center justify-between gap-6 px-5 sm:px-8">
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, '/')}
            className="flex shrink-0 items-center gap-3 text-[#142737] no-underline"
            aria-label="RIAS Concept — Accueil"
          >
            <BrandMark />
            <span className="flex flex-col leading-none">
              <span className="font-['Manrope'] text-[16px] font-bold tracking-tight text-[#142737] whitespace-nowrap">
                RIAS Concept
              </span>
              <span className="mt-1 text-[11px] font-medium tracking-[0.06em] text-[#142737]/72 uppercase whitespace-nowrap">
                Organisation industrielle
              </span>
            </span>
          </a>

          <nav aria-label="Navigation principale" className="hidden items-center gap-7 lg:flex">
            <div ref={dropdownRef} className="relative">
              <button
                type="button"
                aria-expanded={servicesOpen}
                aria-controls="expertises-menu"
                aria-current={isServicesActive ? 'page' : undefined}
                onClick={() => setServicesOpen((prev) => !prev)}
                className={`inline-flex shrink-0 items-center gap-1.5 text-sm font-medium whitespace-nowrap transition-colors ${
                  isServicesActive
                    ? 'text-[#A64A1D]'
                    : 'text-[#142737] hover:text-[#A64A1D]'
                }`}
              >
                Expertises
                <ChevronDown
                  className={`h-4 w-4 transition-transform ${servicesOpen ? 'rotate-180' : ''}`}
                  aria-hidden="true"
                />
              </button>

              {servicesOpen && (
                <div
                  id="expertises-menu"
                  className="absolute top-full left-0 mt-4 w-[320px] rounded-xl border border-[#142737]/12 bg-[#FFFFFF] p-2 shadow-xl shadow-[#142737]/8"
                >
                  <a
                    href="/expertises/"
                    onClick={(e) => handleLinkClick(e, '/expertises/')}
                    className="flex items-center justify-between rounded-lg px-3.5 py-2.5 text-sm font-semibold text-[#142737] transition-colors hover:bg-[#EEECE5]"
                  >
                    <span>Vue d’ensemble des expertises</span>
                    <ArrowRight className="h-4 w-4 text-[#A64A1D]" aria-hidden="true" />
                  </a>
                  <div className="my-1.5 h-px bg-[#142737]/10" />
                  {SERVICES.map((service) => (
                    <a
                      key={service.id}
                      href={service.route}
                      onClick={(e) => handleLinkClick(e, service.route)}
                      className={`block rounded-lg px-3.5 py-2.5 transition-colors hover:bg-[#EEECE5] ${
                        currentRoute === service.route ? 'bg-[#EEECE5]/70' : ''
                      }`}
                    >
                      <span className="flex items-baseline gap-2.5">
                        <span className="tabular-nums text-xs font-semibold text-[#A64A1D]">
                          {service.number}
                        </span>
                        <span className="text-sm font-medium text-[#142737]">
                          {service.shortTitle}
                        </span>
                      </span>
                    </a>
                  ))}
                </div>
              )}
            </div>

            {(
              [
                { label: 'Secteurs', route: '/secteurs/' },
                { label: 'Méthode', route: '/methodologie/' },
                { label: 'Ressources', route: '/ressources/' },
                { label: 'À propos', route: '/a-propos/' },
              ] as const
            ).map((item) => (
              <a
                key={item.route}
                href={item.route}
                onClick={(e) => handleLinkClick(e, item.route)}
                aria-current={currentRoute === item.route ? 'page' : undefined}
                className={`shrink-0 text-sm font-medium whitespace-nowrap transition-colors ${
                  currentRoute === item.route
                    ? 'text-[#A64A1D]'
                    : 'text-[#142737] hover:text-[#A64A1D]'
                }`}
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="flex shrink-0 items-center gap-2 xl:gap-3">
            <a href={COMPANY.phoneHref} onClick={() => trackEvent('phone_click', { placement: 'header' })} aria-label={`Appeler RIAS Concept au ${COMPANY.phoneDisplay}`} className="hidden min-h-11 items-center gap-1.5 text-xs font-semibold text-[#142737] hover:text-[#A64A1D] lg:inline-flex">
              <Phone className="h-4 w-4 text-[#A64A1D]" aria-hidden="true" />
              <span className="hidden xl:inline">{COMPANY.phoneDisplay}</span>
            </a>
            <a href={COMPANY.whatsappHref} target="_blank" rel="noopener noreferrer" onClick={() => trackEvent('whatsapp_click', { placement: 'header' })} aria-label="Contacter RIAS Concept sur WhatsApp" className="hidden min-h-11 items-center gap-1.5 text-xs font-semibold text-[#142737] hover:text-[#A64A1D] lg:inline-flex">
              <MessageCircle className="h-4 w-4 text-[#A64A1D]" aria-hidden="true" />
              <span className="hidden xl:inline">WhatsApp</span>
            </a>
            <a
              href="/contact/"
              onClick={(e) => {
                trackEvent('cta_click', { cta_name: 'header_devis', placement: 'header' });
                handleLinkClick(e, '/contact/');
              }}
              className="hidden shrink-0 items-center gap-2 rounded-lg bg-[#142737] px-4 py-2.5 text-sm font-semibold whitespace-nowrap text-[#F7F6F1] transition-colors hover:bg-[#A64A1D] sm:inline-flex"
            >
              Demander un devis
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </a>

            <details
              ref={mobileMenuRef}
              className="mobile-menu group relative lg:hidden"
              onClick={(e) => {
                if ((e.target as HTMLElement).closest('a') && mobileMenuRef.current) {
                  mobileMenuRef.current.open = false;
                }
              }}
            >
              <summary
                aria-label="Navigation mobile"
                className="mobile-menu-trigger inline-flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-lg border border-[#142737]/15 text-[#142737] transition-colors hover:bg-[#EEECE5] [&::-webkit-details-marker]:hidden"
              >
                <Menu className="mobile-menu-open-icon h-5 w-5" aria-hidden="true" />
                <X className="mobile-menu-close-icon h-5 w-5" aria-hidden="true" />
                <span className="sr-only">Ouvrir ou fermer le menu de navigation</span>
              </summary>
            </details>
          </div>
        </div>

        <div
          id="mobile-navigation"
          onClick={(e) => {
            if ((e.target as HTMLElement).closest('a') && mobileMenuRef.current) mobileMenuRef.current.open = false;
          }}
                
          className="border-t border-[#142737]/10 bg-[#F7F6F1] px-5 pt-4 pb-6 lg:hidden"
        >
            <nav aria-label="Navigation mobile" className="flex flex-col gap-1">
              <a
                href="/expertises/"
                onClick={(e) => handleLinkClick(e, '/expertises/')}
                aria-current={isServicesActive ? 'page' : undefined}
                className="rounded-lg px-3 py-2.5 text-base font-semibold text-[#142737] hover:bg-[#EEECE5]"
              >
                Expertises
              </a>
              <div className="ml-3 flex flex-col gap-0.5 border-l border-[#142737]/12 pl-3">
                {SERVICES.map((service) => (
                  <a
                    key={service.id}
                    href={service.route}
                    onClick={(e) => handleLinkClick(e, service.route)}
                    aria-current={currentRoute === service.route ? 'page' : undefined}
                    className="flex min-h-11 items-center rounded-lg px-2 py-2 text-sm text-[#142737]/85 hover:bg-[#EEECE5] hover:text-[#142737]"
                  >
                    {service.number} — {service.shortTitle}
                  </a>
                ))}
              </div>
              {(
                [
                  { label: 'Secteurs', route: '/secteurs/' },
                  { label: 'Méthodologie', route: '/methodologie/' },
                  { label: 'Ressources & guides', route: '/ressources/' },
                  { label: 'Questions fréquentes', route: '/faq/' },
                  { label: 'À propos', route: '/a-propos/' },
                  { label: 'Contact', route: '/contact/' },
                ] as const
              ).map((item) => (
                <a
                  key={item.route}
                  href={item.route}
                  onClick={(e) => handleLinkClick(e, item.route)}
                  aria-current={currentRoute === item.route ? 'page' : undefined}
                  className={`rounded-lg px-3 py-2.5 text-base font-medium hover:bg-[#EEECE5] ${
                    currentRoute === item.route ? 'text-[#A64A1D]' : 'text-[#142737]'
                  }`}
                >
                  {item.label}
                </a>
              ))}
            </nav>

            <div className="mt-5 border-t border-[#142737]/10 pt-4">
              <a
                href="/contact/"
                onClick={(e) => {
                  trackEvent('cta_click', { cta_name: 'mobile_devis', placement: 'mobile_menu' });
                  handleLinkClick(e, '/contact/');
                }}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-[#142737] px-4 py-3 text-sm font-semibold text-[#F7F6F1] hover:bg-[#A64A1D]"
              >
                Demander un devis
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </a>
              <div className="mt-3 flex flex-wrap gap-3 text-sm">
                <a
                  href={COMPANY.phoneHref}
                  onClick={() => trackEvent('phone_click', { placement: 'mobile_menu' })}
                  className="inline-flex min-h-11 items-center gap-1.5 px-2 text-[#142737] hover:text-[#A64A1D]"
                >
                  <Phone className="h-4 w-4 text-[#A64A1D]" aria-hidden="true" />
                  {COMPANY.phoneDisplay}
                </a>
                <a
                  href={COMPANY.whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackEvent('whatsapp_click', { placement: 'mobile_menu' })}
                  className="inline-flex min-h-11 items-center gap-1.5 px-2 text-[#142737] hover:text-[#A64A1D]"
                >
                  <MessageCircle className="h-4 w-4 text-[#A64A1D]" aria-hidden="true" />
                  WhatsApp
                </a>
              </div>
            </div>
        </div>
      </header>

      <main id="contenu" tabIndex={-1} className="flex-1 outline-none">
        {children}
      </main>

      <footer className="border-t border-[#142737]/10 bg-[#142737] text-[#F7F6F1]">
        <div className="mx-auto max-w-7xl px-5 py-16 sm:px-8 lg:py-20">
          <div className="grid gap-12 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <a
                href="/"
                onClick={(e) => handleLinkClick(e, '/')}
                className="inline-flex items-center gap-3 no-underline"
              >
                <BrandMark inverted />
                <span className="font-['Manrope'] text-lg font-bold tracking-tight text-[#F7F6F1]">
                  {COMPANY.brandName}
                </span>
              </a>
              <p className="mt-5 max-w-sm text-sm leading-relaxed text-[#EEECE5]/80">
                {COMPANY.signature} Marquage au sol industriel, signalétique professionnelle et
                plans de circulation pour les sites industriels et logistiques au Maroc.
              </p>
              <p className="mt-4 text-xs text-[#EEECE5]/75">
                {COMPANY.brandName} {COMPANY.legalForm} — Casablanca, Maroc
              </p>
            </div>

            <div className="lg:col-span-3">
              <h2 className="text-xs font-semibold tracking-[0.12em] text-[#D98148] uppercase">
                Expertises
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li>
                  <a
                    href="/expertises/"
                    onClick={(e) => handleLinkClick(e, '/expertises/')}
                    className="inline-flex min-h-11 items-center text-[#EEECE5]/85 transition-colors hover:text-[#F7F6F1]"
                  >
                    Toutes nos expertises
                  </a>
                </li>
                {SERVICES.map((service) => (
                  <li key={service.id}>
                    <a
                      href={service.route}
                      onClick={(e) => handleLinkClick(e, service.route)}
                      className="text-[#EEECE5]/85 transition-colors hover:text-[#F7F6F1]"
                    >
                      {service.shortTitle}
                    </a>
                  </li>
                ))}
                <li>
                  <a
                    href="/methodologie/"
                    onClick={(e) => handleLinkClick(e, '/methodologie/')}
                    className="text-[#EEECE5]/85 transition-colors hover:text-[#F7F6F1]"
                  >
                    Méthodologie
                  </a>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-2">
              <h2 className="text-xs font-semibold tracking-[0.12em] text-[#D98148] uppercase">
                Informations
              </h2>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li>
                  <a
                    href="/secteurs/"
                    onClick={(e) => handleLinkClick(e, '/secteurs/')}
                    className="text-[#EEECE5]/85 transition-colors hover:text-[#F7F6F1]"
                  >
                    Secteurs ciblés
                  </a>
                </li>
                <li>
                  <a
                    href="/a-propos/"
                    onClick={(e) => handleLinkClick(e, '/a-propos/')}
                    className="text-[#EEECE5]/85 transition-colors hover:text-[#F7F6F1]"
                  >
                    À propos
                  </a>
                </li>
                <li>
                  <a
                    href="/ressources/"
                    onClick={(e) => handleLinkClick(e, '/ressources/')}
                    className="text-[#EEECE5]/85 transition-colors hover:text-[#F7F6F1]"
                  >
                    Ressources
                  </a>
                </li>
                <li>
                  <a
                    href="/faq/"
                    onClick={(e) => handleLinkClick(e, '/faq/')}
                    className="text-[#EEECE5]/85 transition-colors hover:text-[#F7F6F1]"
                  >
                    FAQ
                  </a>
                </li>
                <li>
                  <a
                    href="/contact/"
                    onClick={(e) => handleLinkClick(e, '/contact/')}
                    className="text-[#EEECE5]/85 transition-colors hover:text-[#F7F6F1]"
                  >
                    Contact
                  </a>
                </li>
              </ul>
            </div>

            <div className="lg:col-span-3">
              <h2 className="text-xs font-semibold tracking-[0.12em] text-[#D98148] uppercase">
                Contact direct
              </h2>
              <ul className="mt-4 space-y-3 text-sm text-[#EEECE5]/85">
                <li>
                  <a
                    href={COMPANY.phoneHref}
                    onClick={() => trackEvent('phone_click', { placement: 'footer' })}
                    className="inline-flex min-h-11 items-center gap-2.5 transition-colors hover:text-[#F7F6F1]"
                  >
                    <Phone className="h-4 w-4 shrink-0 text-[#D98148]" aria-hidden="true" />
                    <span className="tabular-nums">{COMPANY.phoneDisplay}</span>
                  </a>
                </li>
                <li>
                  <a
                    href={`mailto:${COMPANY.email}`}
                    onClick={() => trackEvent('email_click', { placement: 'footer' })}
                    className="inline-flex min-h-11 items-center gap-2.5 break-all transition-colors hover:text-[#F7F6F1]"
                  >
                    <Mail className="h-4 w-4 shrink-0 text-[#D98148]" aria-hidden="true" />
                    <span>{COMPANY.email}</span>
                  </a>
                </li>
                <li>
                  <a
                    href={COMPANY.whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackEvent('whatsapp_click', { placement: 'footer' })}
                    className="inline-flex min-h-11 items-center gap-2.5 transition-colors hover:text-[#F7F6F1]"
                  >
                    <MessageCircle className="h-4 w-4 shrink-0 text-[#D98148]" aria-hidden="true" />
                    <span>Échanger sur WhatsApp</span>
                  </a>
                </li>
                <li className="flex items-start gap-2.5 pt-1 text-xs leading-relaxed text-[#EEECE5]/75">
                  <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#D98148]" aria-hidden="true" />
                  <span>{COMPANY.address}</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="mt-14 flex flex-col gap-4 border-t border-[#EEECE5]/12 pt-8 text-xs text-[#EEECE5]/70 sm:flex-row sm:items-center sm:justify-between">
            <p>
              © {new Date().getFullYear()} {COMPANY.brandName} {COMPANY.legalForm}. RC {COMPANY.rc}{' '}
              — ICE {COMPANY.ice}.
            </p>
            <div className="flex flex-wrap items-center gap-5">
              <a
                href="/mentions-legales/"
                onClick={(e) => handleLinkClick(e, '/mentions-legales/')}
                className="inline-flex min-h-11 items-center transition-colors hover:text-[#F7F6F1]"
              >
                Mentions légales
              </a>
              <a
                href="/confidentialite/"
                onClick={(e) => handleLinkClick(e, '/confidentialite/')}
                className="inline-flex min-h-11 items-center transition-colors hover:text-[#F7F6F1]"
              >
                Politique de confidentialité
              </a>
            </div>
          </div>
        </div>
      </footer>

      {showConsentBanner && (
        <div
          role="dialog"
          aria-label="Gestion des cookies de mesure d’audience"
          className="fixed right-4 bottom-4 left-4 z-50 mx-auto max-w-2xl rounded-xl border border-[#142737]/15 bg-[#142737] p-5 text-[#F7F6F1] shadow-2xl"
        >
          <p className="text-sm leading-relaxed text-[#EEECE5]/90">
            Nous souhaitons utiliser un outil de mesure d’audience sans données personnelles pour
            améliorer l’ergonomie du site. Vous pouvez accepter ou refuser librement.
          </p>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => handleConsent(true)}
              className="min-h-11 rounded-lg bg-[#D98148] px-4 py-3 text-xs font-semibold text-[#111820] hover:bg-[#F7F6F1]"
            >
              Accepter
            </button>
            <button
              type="button"
              onClick={() => handleConsent(false)}
              className="min-h-11 rounded-lg border border-[#EEECE5]/30 px-4 py-3 text-xs font-semibold text-[#F7F6F1] hover:bg-[#EEECE5]/10"
            >
              Refuser
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
