import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useDocumentMeta } from '@/hooks/useDocumentMeta';

const NotFound = () => {
  const { t } = useTranslation();
  useDocumentMeta('notFound', { noIndex: true });

  return (
    <div className="min-h-screen bg-black text-white selection:bg-[#D4AF37] selection:text-black">
      <Navbar />
      <div className="container mx-auto px-8 pt-[200px] pb-32 flex items-center justify-center">
        <div className="text-center">
          <h1 className="t-hero font-serif font-bold text-[#D4AF37] leading-none mb-6">
            {t('notFound.title')}
          </h1>
          <p className="t-body text-slate-400 mb-10">
            {t('notFound.message')}
          </p>
          <Link
            to="/"
            className="t-label inline-block bg-[#D4AF37] text-black px-10 py-4 rounded-none font-tech font-black tracking-[0.25em] uppercase hover:bg-white transition-all duration-500"
          >
            {t('notFound.returnHome')}
          </Link>
        </div>
      </div>
      <Footer />
    </div>
  );
};

export default NotFound;
