
import { toast } from "sonner";
import { copyToClipboard, downloadAsPDF, downloadAsPNG, shareToWhatsApp } from '../utils/cardGeneration';
import { DEFAULT_SOCIAL_IMAGE } from "@/utils/socialSharing";
import { trackCardDownload, trackGAEventOncePerSession, TRANSLATION_CARD_EVENTS } from "@/utils/googleAnalytics";
import { notifyCardDownloaded } from "@/utils/cardDownloadSignal";

export function useAllergyCardSharing() {
  const handleCopyToClipboard = (generatedCard: string | null, translatedCard: string | null) => {
    if (!generatedCard) {
      toast.error("No card content to copy. Please generate the card first.");
      return;
    }
    
    copyToClipboard(generatedCard, translatedCard);
  };

  // Export tracking fires only after the file was actually generated and
  // handed to the browser (the download functions resolve true), never on a
  // failed export, and at most once per session per format. No card content
  // or allergens are sent. `card_download` (audience plan, 2027-01-01) counts
  // every download with the card's language; the allergies stay out. The
  // support offer in the thank-you block listens for notifyCardDownloaded().
  const handleDownloadPDF = async (allergies: string[], translatedCard: string | null, language?: string) => {
    if (await downloadAsPDF(allergies, translatedCard)) {
      trackGAEventOncePerSession(TRANSLATION_CARD_EVENTS.pdfExported);
      trackCardDownload('pdf', language);
      notifyCardDownloaded('pdf');
    }
  };

  const handleDownloadPNG = async (allergies: string[], translatedCard: string | null, language?: string) => {
    if (await downloadAsPNG(allergies, translatedCard)) {
      trackGAEventOncePerSession(TRANSLATION_CARD_EVENTS.pngExported);
      trackCardDownload('png', language);
      notifyCardDownloaded('png');
    }
  };

  const handleShareToWhatsApp = (generatedCard: string | null, translatedCard: string | null) => {
    if (!generatedCard) {
      toast.error("No card content to share. Please generate the card first.");
      return;
    }
    
    // Add meta tags temporarily to enhance sharing
    const ensureMetaTags = () => {
      const baseUrl = 'https://www.allergy-free-travel.com';
      const imagePath = DEFAULT_SOCIAL_IMAGE; // Use our consistent main image
      const title = "My Allergy Translation Card";
      const description = "Custom allergy translation card from Allergy-Free Travel";
      
      // Check if these tags already exist and update only if needed
      const updateOrCreateTag = (property: string, content: string) => {
        let tag = document.querySelector(`meta[property="${property}"]`) as HTMLMetaElement;
        if (!tag) {
          tag = document.createElement('meta');
          tag.setAttribute('property', property);
          document.head.appendChild(tag);
        }
        tag.content = content;
      };
      
      updateOrCreateTag('og:image', imagePath);
      updateOrCreateTag('og:image:type', 'image/png');
      updateOrCreateTag('og:image:width', '1200');
      updateOrCreateTag('og:image:height', '630');
      updateOrCreateTag('og:image:alt', 'Poolside vacation scene with palm trees – Allergy-Free Travel');
      updateOrCreateTag('og:image:secure_url', imagePath);
      updateOrCreateTag('og:title', title);
      updateOrCreateTag('og:description', description);
      updateOrCreateTag('og:site_name', 'Allergy-Free Travel');
      updateOrCreateTag('og:locale', 'en_US');
      
      // WhatsApp specific meta tags with itemprop
      // These tags are crucial for WhatsApp sharing
      const addItemPropTags = () => {
        // Remove any existing itemprop tags
        const existingTags = document.querySelectorAll('[itemprop="thumbnailUrl"], [itemprop="thumbnail"]');
        existingTags.forEach(tag => tag.remove());
        
        // Add thumbnailUrl
        const thumbLink = document.createElement('link');
        thumbLink.setAttribute('itemprop', 'thumbnailUrl');
        thumbLink.setAttribute('href', imagePath);
        document.head.appendChild(thumbLink);
        
        // Add thumbnail object
        const thumbSpan = document.createElement('span');
        thumbSpan.setAttribute('itemprop', 'thumbnail');
        thumbSpan.setAttribute('itemscope', '');
        thumbSpan.setAttribute('itemtype', 'http://schema.org/ImageObject');
        
        const urlLink = document.createElement('link');
        urlLink.setAttribute('itemprop', 'url');
        urlLink.setAttribute('href', imagePath);
        
        thumbSpan.appendChild(urlLink);
        document.head.appendChild(thumbSpan);
        
        // Add explicit image_src link for Facebook
        const imageSrc = document.createElement('link');
        imageSrc.setAttribute('rel', 'image_src');
        imageSrc.setAttribute('href', imagePath);
        document.head.appendChild(imageSrc);
      };
      
      addItemPropTags();
      
      // Twitter tags
      const updateOrCreateTwitterTag = (name: string, content: string) => {
        let tag = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement;
        if (!tag) {
          tag = document.createElement('meta');
          tag.setAttribute('name', name);
          document.head.appendChild(tag);
        }
        tag.content = content;
      };
      
      updateOrCreateTwitterTag('twitter:card', 'summary_large_image');
      updateOrCreateTwitterTag('twitter:image', imagePath);
      updateOrCreateTwitterTag('twitter:title', title);
      updateOrCreateTwitterTag('twitter:description', description);
      
      // Add HTML prefix for OG tags
      const htmlTag = document.querySelector('html');
      if (htmlTag) {
        htmlTag.setAttribute('prefix', 'og: https://ogp.me/ns#');
      }
      
      console.log('Social sharing metadata updated for WhatsApp sharing');
    };
    
    ensureMetaTags();
    
    // Use navigator.share API if available for better sharing experience
    if (navigator.share) {
      try {
        navigator.share({
          title: 'My Allergy Translation Card',
          text: generatedCard + (translatedCard ? '\n\n' + translatedCard : ''),
          url: window.location.href
        }).then(() => {
          toast.success("Successfully shared!");
        }).catch((error) => {
          console.error('Sharing failed:', error);
          // Fall back to WhatsApp if sharing API fails
          shareToWhatsApp(generatedCard, translatedCard);
        });
      } catch (error) {
        console.error('Error sharing:', error);
        // Fall back to WhatsApp if sharing API errors
        shareToWhatsApp(generatedCard, translatedCard);
      }
    } else {
      // Use direct WhatsApp sharing as fallback
      shareToWhatsApp(generatedCard, translatedCard);
    }
  };

  return {
    handleCopyToClipboard,
    handleDownloadPDF,
    handleDownloadPNG,
    handleShareToWhatsApp
  };
}
