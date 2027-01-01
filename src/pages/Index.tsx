import { useEffect } from 'react';
import Navbar from '@/components/Navbar';
import Footer from '@/components/Footer';
import SupportChatbot from '@/components/SupportChatbot';
import SupportChatbotBoundary from '@/components/SupportChatbotBoundary';
import MarketTicker from '@/components/MarketTicker';
import HomeHero from '@/components/HomeHero';
import BrandStatusRow from '@/components/BrandStatusRow';
import LandingStory from '@/components/LandingStory';
import BelowHeroSections from '@/components/BelowHeroSections';
import { useDocumentMeta } from '@/hooks/useDocumentMeta';
import { useTranslation } from 'react-i18next';

const Index = () => {
  useDocumentMeta('home');
  const { i18n } = useTranslation();
  const lang = (i18n.resolvedLanguage || i18n.language || 'en').split('-')[0];

  useEffect(() => {
    document.documentElement.dir = ['ar', 'he'].includes(lang) ? 'rtl' : 'ltr';
  }, [lang]);

  return <div className="landing-home min-h-screen bg-black text-white selection:bg-[#C5A059] selection:text-black">
    <Navbar />
    <MarketTicker />
    <SupportChatbotBoundary><SupportChatbot /></SupportChatbotBoundary>
    <main id="main-content" tabIndex={-1}>
      <HomeHero />
      <BrandStatusRow />
      <LandingStory />
      <BelowHeroSections />
    </main>
    <Footer />
  </div>;
};

export default Index;
