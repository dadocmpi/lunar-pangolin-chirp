import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { Compass } from "lucide-react";
import Navbar from "@/components/Navbar";
import Footer from "@/components/Footer";
import { useDocumentMeta } from '@/hooks/useDocumentMeta';

const NotFound = () => {
  const { t } = useTranslation();
  useDocumentMeta('notFound', { noIndex: true });

  return (
    <div className="min-h-screen bg-black text-white selection:bg-[#C5A059] selection:text-black">
      <Navbar />
      <div className="container mx-auto px-8 pt-[200px] pb-32 flex items-center justify-center">
        <div className="text-center">
          <div className="mx-auto mb-8 flex h-20 w-20 items-center justify-center border border-[#C5A059]/25 bg-[#C5A059]/5">
            <Compass size={36} strokeWidth={1.25} className="text-[#C5A059]" aria-hidden="true" />
          </div>
          <h1 className="t-hero font-serif font-bold text-[#C5A059] leading-none mb-6">
            {t('notFound.title')}
          </h1>
          <p className="t-body text-slate-400 mb-10">
            {t('notFound.message')}
          </p>
          <Link
            to="/"
            className="t-label inline-block bg-[#C5A059] text-black px-10 py-4 rounded-none font-tech font-black tracking-[0.25em] uppercase hover:bg-[#D6B874] transition-all duration-500"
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
