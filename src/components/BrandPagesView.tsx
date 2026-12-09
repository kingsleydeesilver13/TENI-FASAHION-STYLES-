import { useState } from 'react';
import {
  Award,
  Handshake,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Send,
  Sparkles,
} from 'lucide-react';
import {
  submitAffiliateInFirestore,
  submitContactMessageInFirestore,
  submitPartnerInFirestore,
} from '../lib/firestoreStore.ts';
import { BRAND_INFO, buildWhatsAppUrl } from '../lib/format.ts';
import { SmartImage } from './SmartImage.tsx';

export function AboutPageView({ onOpenShop }: { onOpenShop: () => void }) {
  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
        <div className="lg:col-span-6 space-y-5">
          <p className="text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF]">
            Our Brand Story
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
            Teni Fashion Styles (TFS)
          </h1>
          <p className="text-base leading-relaxed text-[#3E2F54] dark:text-[#CFC0E3]">
            {BRAND_INFO.mission}
          </p>
          <p className="text-base leading-relaxed text-[#3E2F54] dark:text-[#CFC0E3]">
            Headquartered in Ibadan, Oyo State, Nigeria, TFS celebrates effortless everyday elegance for both men and women. Whether it is our hand-dyed Kampala Joggers crafted alongside Yoruba textile artisans, crisp heavyweight Plain Joggers, or our signature Plain & Sticker Jorts, every stitch is inspected so you step out feeling confident without overpaying.
          </p>
          <button
            type="button"
            onClick={onOpenShop}
            className="px-6 py-3 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] text-white text-sm font-semibold transition-colors"
          >
            Explore Our 5 Collections
          </button>
        </div>

        <div className="lg:col-span-6 aspect-[4/3] rounded-3xl overflow-hidden border border-[#E4D3F8] dark:border-[#2E1F45] shadow-lg">
          <SmartImage
            src="/assets/aistudio/WhatsApp_Image_2026-11-23_at_10.14.35_05aaac0c.jpeg"
            alt="Teni Fashion Styles Ibadan Atelier — Kampala Joggers Rack"
          />
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="p-6 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-2">
          <p className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
            01. Comfort First
          </p>
          <p className="text-sm text-[#5A4970] dark:text-[#B4A3CC] leading-relaxed">
            Breathable combed cotton fleece, washed denim, and soft ribbed cuffs tailored for Nigerian weather.
          </p>
        </div>
        <div className="p-6 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-2">
          <p className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
            02. Unisex Tailoring
          </p>
          <p className="text-sm text-[#5A4970] dark:text-[#B4A3CC] leading-relaxed">
            Proportioned silhouettes engineered to drape cleanly on both men and women from sizes S to XXL.
          </p>
        </div>
        <div className="p-6 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-2">
          <p className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
            03. Honest Luxury Pricing
          </p>
          <p className="text-sm text-[#5A4970] dark:text-[#B4A3CC] leading-relaxed">
            Standout quality between ₦10,000 and ₦14,000—making premium everyday fashion accessible.
          </p>
        </div>
      </div>
    </div>
  );
}

export function ContactPageView() {
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [subject, setSubject] = useState('Order or Sizing Inquiry');
  const [message, setMessage] = useState('');
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [sending, setSending] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    setSending(true);
    try {
      await submitContactMessageInFirestore({ name, contact, subject, message });
      setStatus({ type: 'ok', text: 'Message received! Our Ibadan team will reply shortly.' });
      setName('');
      setContact('');
      setMessage('');
    } catch (err) {
      setStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Unable to send message.',
      });
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div>
        <p className="text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF]">
          Customer Concierge
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] mt-1">
          How To Contact Us
        </h1>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 space-y-4">
          <div className="p-6 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-4">
            <h2 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
              Direct Channels
            </h2>
            <div className="space-y-3 text-sm">
              <p className="flex items-center gap-3 text-[#3E2F54] dark:text-[#CFC0E3]">
                <MapPin className="w-4 h-4 text-[#6D11B8] dark:text-[#C77DFF] shrink-0" />
                <span>Location: {BRAND_INFO.location}</span>
              </p>
              <p className="flex items-center gap-3 text-[#3E2F54] dark:text-[#CFC0E3]">
                <MessageCircle className="w-4 h-4 text-[#6D11B8] dark:text-[#C77DFF] shrink-0" />
                <span>WhatsApp: {BRAND_INFO.whatsappDisplay}</span>
              </p>
              <p className="flex items-center gap-3 text-[#3E2F54] dark:text-[#CFC0E3]">
                <Mail className="w-4 h-4 text-[#6D11B8] dark:text-[#C77DFF] shrink-0" />
                <span>Gmail: {BRAND_INFO.email}</span>
              </p>
              <p className="flex items-center gap-3 text-[#3E2F54] dark:text-[#CFC0E3]">
                <Instagram className="w-4 h-4 text-[#6D11B8] dark:text-[#C77DFF] shrink-0" />
                <span>Instagram & TikTok: {BRAND_INFO.instagramHandle}</span>
              </p>
            </div>
            <div className="pt-2">
              <a
                href={buildWhatsAppUrl('Hi TFS, I would like to speak with your support team.')}
                target="_blank"
                rel="noopener noreferrer"
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-5 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] text-white text-sm font-semibold transition-colors"
              >
                <MessageCircle className="w-4 h-4" />
                Chat Immediately on WhatsApp
              </a>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7 p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45]">
          <h2 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] mb-4">
            Send Us a Message
          </h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                type="text"
                required
                placeholder="Your Full Name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
              />
              <input
                type="text"
                required
                placeholder="WhatsApp Number or Email"
                value={contact}
                onChange={(e) => setContact(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
              />
            </div>
            <input
              type="text"
              placeholder="Subject"
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
            />
            <textarea
              required
              rows={4}
              placeholder="How can we help you today?"
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
            />
            {status && (
              <p
                className={`text-xs font-medium ${
                  status.type === 'ok'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {status.text}
              </p>
            )}
            <button
              type="submit"
              disabled={sending}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              <Send className="w-4 h-4" />
              {sending ? 'Sending...' : 'Send Message'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function AffiliatesPageView() {
  const [fullName, setFullName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [socialHandle, setSocialHandle] = useState('');
  const [platform, setPlatform] = useState('TikTok & Instagram');
  const [audienceNote, setAudienceNote] = useState('');
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    setSubmitting(true);
    try {
      await submitAffiliateInFirestore({
        fullName,
        whatsappNumber,
        socialHandle,
        platform,
        audienceNote,
      });
      setStatus({
        type: 'ok',
        text: 'Affiliate application submitted! Our Ibadan team will contact you on WhatsApp with your referral code.',
      });
      setFullName('');
      setWhatsappNumber('');
      setSocialHandle('');
      setAudienceNote('');
    } catch (err) {
      setStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not submit application.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-10">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-6 space-y-5">
          <p className="text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF]">
            Earn With TFS
          </p>
          <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
            Teni Fashion Styles Affiliate Program
          </h1>
          <p className="text-base leading-relaxed text-[#3E2F54] dark:text-[#CFC0E3]">
            Love rocking TFS joggers and jorts? Join our creator & campus ambassador network and earn cash commissions every time someone orders through your recommendation.
          </p>

          <div className="space-y-3 pt-2">
            <div className="p-4 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] flex items-start gap-3">
              <Award className="w-5 h-5 text-[#6D11B8] dark:text-[#C77DFF] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                  10% Commission on Every Confirmed Sale
                </p>
                <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC] mt-0.5">
                  Earn ₦1,000–₦1,400 per single item sold, paid directly via Naira bank transfer every Friday.
                </p>
              </div>
            </div>
            <div className="p-4 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] flex items-start gap-3">
              <Sparkles className="w-5 h-5 text-[#6D11B8] dark:text-[#C77DFF] shrink-0 mt-0.5" />
              <div>
                <p className="text-sm font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
                  Creator Lookbook Perks & Early Drops
                </p>
                <p className="text-xs text-[#5A4970] dark:text-[#B4A3CC] mt-0.5">
                  Top monthly affiliates receive complimentary Kampala & Sticker Jorts drops and feature slots on @Teni fashion styles.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6 p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45]">
          <h2 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] mb-4">
            Apply to Become an Affiliate
          </h2>
          <form onSubmit={handleSubmit} className="space-y-3.5">
            <input
              type="text"
              required
              placeholder="Full Name"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
            />
            <input
              type="tel"
              required
              placeholder="WhatsApp Number"
              value={whatsappNumber}
              onChange={(e) => setWhatsappNumber(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                required
                placeholder="Social Handle (e.g. @teni_fit)"
                value={socialHandle}
                onChange={(e) => setSocialHandle(e.target.value)}
                className="w-full px-4 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
              />
              <select
                value={platform}
                onChange={(e) => setPlatform(e.target.value)}
                aria-label="Primary platform"
                className="w-full px-4 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
              >
                <option value="TikTok & Instagram">TikTok & Instagram</option>
                <option value="WhatsApp TV / Campus">WhatsApp TV / Campus</option>
                <option value="YouTube / Blog">YouTube / Blog</option>
              </select>
            </div>
            <textarea
              rows={3}
              placeholder="Tell us briefly about your audience or campus..."
              value={audienceNote}
              onChange={(e) => setAudienceNote(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
            />
            {status && (
              <p
                className={`text-xs font-medium ${
                  status.type === 'ok'
                    ? 'text-emerald-700 dark:text-emerald-400'
                    : 'text-red-600 dark:text-red-400'
                }`}
              >
                {status.text}
              </p>
            )}
            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3 px-6 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
            >
              {submitting ? 'Submitting...' : 'Submit Affiliate Application'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export function PartnersPageView() {
  const [organizationName, setOrganizationName] = useState('');
  const [contactName, setContactName] = useState('');
  const [emailOrPhone, setEmailOrPhone] = useState('');
  const [partnershipType, setPartnershipType] = useState('Boutique Stockist / Wholesale');
  const [proposal, setProposal] = useState('');
  const [status, setStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const partners = [
    {
      name: 'Ogun & Ibadan Kampala Dye Guild',
      role: 'Artisanal Hand-Dye Partner',
      detail: 'Small-batch colourfast batik & tie-dye finishing powering the Kampala Joggers Collection.',
    },
    {
      name: 'Bodija Swift Dispatch',
      role: 'Ibadan Metro Logistics',
      detail: 'Same-day doorstep rider coverage across Ibadan campuses, estates, and business districts.',
    },
    {
      name: 'Southwest Interstate Express',
      role: 'Nationwide Fulfillment',
      detail: 'Reliable 24–72 hour parcel delivery to Lagos, Abuja, Port Harcourt, and 30+ states.',
    },
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatus(null);
    setSubmitting(true);
    try {
      await submitPartnerInFirestore({
        organizationName,
        contactName,
        emailOrPhone,
        partnershipType,
        proposal,
      });
      setStatus({
        type: 'ok',
        text: 'Partnership proposal received! TFS management will review and reach out.',
      });
      setOrganizationName('');
      setContactName('');
      setEmailOrPhone('');
      setProposal('');
    } catch (err) {
      setStatus({
        type: 'err',
        text: err instanceof Error ? err.message : 'Could not submit inquiry.',
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
      <div>
        <p className="text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF]">
          Collaborate With TFS
        </p>
        <h1 className="font-display text-4xl sm:text-5xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] mt-1">
          Business Partners
        </h1>
        <p className="text-base text-[#5A4970] dark:text-[#B4A3CC] mt-2 max-w-2xl">
          We partner with boutiques, textile studios, event stylists, and logistics teams across Nigeria.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {partners.map((p) => (
          <div
            key={p.name}
            className="p-6 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] space-y-2"
          >
            <Handshake className="w-5 h-5 text-[#6D11B8] dark:text-[#C77DFF]" />
            <h2 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF]">
              {p.name}
            </h2>
            <p className="text-xs font-medium text-[#6D11B8] dark:text-[#C77DFF]">{p.role}</p>
            <p className="text-sm text-[#5A4970] dark:text-[#B4A3CC] leading-relaxed">
              {p.detail}
            </p>
          </div>
        ))}
      </div>

      <div className="p-6 sm:p-8 rounded-2xl bg-white dark:bg-[#140D1E] border border-[#E4D3F8] dark:border-[#2E1F45] max-w-3xl">
        <h2 className="font-display text-2xl font-semibold text-[#0D0814] dark:text-[#F7F1FF] mb-4">
          Partner With TFS
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              required
              placeholder="Business / Brand Name"
              value={organizationName}
              onChange={(e) => setOrganizationName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
            />
            <input
              type="text"
              required
              placeholder="Contact Person Name"
              value={contactName}
              onChange={(e) => setContactName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <input
              type="text"
              required
              placeholder="Email or WhatsApp Number"
              value={emailOrPhone}
              onChange={(e) => setEmailOrPhone(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
            />
            <select
              value={partnershipType}
              onChange={(e) => setPartnershipType(e.target.value)}
              aria-label="Partnership type"
              className="w-full px-4 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
            >
              <option value="Boutique Stockist / Wholesale">Boutique Stockist / Wholesale</option>
              <option value="Campus Pop-up / Event">Campus Pop-up / Event</option>
              <option value="Textile / Production Supply">Textile / Production Supply</option>
              <option value="Logistics & Dispatch">Logistics & Dispatch</option>
            </select>
          </div>
          <textarea
            required
            rows={4}
            placeholder="Share your partnership proposal..."
            value={proposal}
            onChange={(e) => setProposal(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border border-[#E4D3F8] dark:border-[#2E1F45] bg-[#FAF6FF] dark:bg-[#0B0711] text-sm text-[#0D0814] dark:text-[#F7F1FF] focus:outline-none focus:border-[#6D11B8]"
          />
          {status && (
            <p
              className={`text-xs font-medium ${
                status.type === 'ok'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : 'text-red-600 dark:text-red-400'
              }`}
            >
              {status.text}
            </p>
          )}
          <button
            type="submit"
            disabled={submitting}
            className="px-6 py-3 rounded-xl bg-[#6D11B8] hover:bg-[#550A94] disabled:opacity-60 text-white text-sm font-semibold transition-colors"
          >
            {submitting ? 'Submitting...' : 'Submit Partnership Proposal'}
          </button>
        </form>
      </div>
    </div>
  );
}
