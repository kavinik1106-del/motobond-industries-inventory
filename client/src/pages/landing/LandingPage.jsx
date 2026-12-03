import { useEffect, useState } from 'react';
import { Helmet } from 'react-helmet-async';
import { Link } from 'react-router-dom';
import {
  ArrowRight, Boxes, Check, ChevronRight, Factory, ImageOff,
  Mail, Menu, ShieldCheck, Truck, X
} from 'lucide-react';
import { useToast } from '../../context/ToastContext';
import { useQuery } from '@tanstack/react-query';
import Button from '../../components/Button';
import Badge from '../../components/Badge';
import Input from '../../components/Input';
import Card from '../../components/Card';
import Modal from '../../components/Modal';
import EmptyState from '../../components/EmptyState';
import ErrorState from '../../components/ErrorState';
import { Skeleton } from '../../components/Skeleton';
import { inventoryService } from '../../services/inventoryService';
import { productService } from '../../services/productService';
import { enquiryService } from '../../services/enquiryService';

const productCategories = [
  {
    name: 'Double-Sided Foam Tape',
    tag: 'Mounting',
    description: 'Foam-based adhesive tapes designed for automotive branding, badges and mounting applications.',
    image: '/images/double-sided-foam-tape.jpg',
    alt: 'Representative black foam and beige double-sided adhesive tape rolls',
    match: ['foam', 'double-sided']
  },
  {
    name: 'VHB Acrylic Tape',
    tag: 'Structural bonding',
    description: 'High-performance acrylic bonding tapes for demanding attachment applications.',
    image: '/images/vhb-acrylic-tape.jpg',
    alt: 'Representative rolls of double-sided acrylic bonding tape',
    match: ['vhb', 'acrylic']
  },
  {
    name: 'Masking Tape',
    tag: 'Finishing',
    description: 'Masking solutions for automotive painting, finishing and surface protection processes.',
    image: '/images/masking-tape.jpg',
    alt: 'Green masking tape roll for painting and finishing work',
    match: ['masking']
  },
  {
    name: 'PET Tape',
    tag: 'Insulation & protection',
    description: 'Polyester-based adhesive tapes for industrial insulation, protection and application requirements.',
    image: '/images/pet-tape.jpg',
    alt: 'Representative clear film-backed adhesive tape roll',
    match: ['pet', 'polyester']
  },
  {
    name: 'Vinyl Tape',
    tag: 'Identification',
    description: 'Flexible adhesive tape solutions for marking, identification and automotive applications.',
    image: '/images/vinyl-tape.jpg',
    alt: 'Black vinyl electrical tape roll',
    match: ['vinyl']
  },
  {
    name: 'Reflective Tape',
    tag: 'Visibility',
    description: 'Reflective tape solutions for visibility, identification and industrial safety marking.',
    image: '/images/reflective-tape.jpg',
    alt: 'Reflective safety tape applied to an industrial parking gate',
    match: ['reflective']
  }
];

const industries = [
  {
    name: 'Automotive Manufacturing',
    description: 'Material support for production, assembly and finishing environments.',
    image: '/images/automotive-assembly-line.jpg',
    alt: 'Robotic arms working on an automotive assembly line'
  },
  {
    name: 'Tier 1 Automotive Suppliers',
    description: 'Specification-led material supply for automotive components and subassemblies.',
    image: '/images/quality-engineering.jpg',
    alt: 'Engineer inspecting equipment in a manufacturing facility'
  },
  {
    name: 'Tier 2 Automotive Suppliers',
    description: 'Organised tape inventory for secondary manufacturing operations.',
    image: '/images/industrial-warehouse.jpg',
    alt: 'Organised industrial warehouse shelving and inventory'
  },
  {
    name: 'Industrial Branding and Stickering',
    description: 'Tape solutions for vehicle graphics, labels and clean application work.',
    image: '/images/adhesive-tape-rolls.jpg',
    alt: 'A selection of adhesive tape rolls arranged for product use'
  }
];

const applications = [
  ['Automotive badges and emblems', '/images/double-sided-foam-tape.jpg', 'Double-sided foam tape used for mounting applications'],
  ['Vehicle branding and stickering', '/images/vinyl-tape.jpg', 'Flexible vinyl tape for vehicle identification work'],
  ['Component mounting', '/images/vhb-acrylic-tape.jpg', 'Double-sided adhesive tape rolls for component bonding'],
  ['Surface masking', '/images/masking-tape.jpg', 'Green masking tape for paint-line finishing'],
  ['Protective applications', '/images/quality-engineering.jpg', 'Quality engineer working in an industrial environment'],
  ['Industrial bonding', '/images/pet-tape.jpg', 'Clear film-backed adhesive tape for industrial applications']
];

const capabilities = [
  ['Multiple tape categories', 'A broad range of adhesive tape types for varied material requirements.', Boxes],
  ['Widths and thicknesses', 'Product specifications available for application-led selection.', Factory],
  ['Roll-wise inventory', 'Individual roll records support traceable stock handling.', ShieldCheck],
  ['Metre-level visibility', 'Available material is tracked by remaining roll length.', Check],
  ['Cutting and handling', 'Stock movements record material issues, cuts and adjustments.', Truck],
  ['Vendor sourcing', 'Supplier information is connected to inventory records.', ChevronRight]
];

const reasons = [
  ['Wide range of tape solutions', 'Explore six representative adhesive tape categories and live inventory listings.', Boxes],
  ['Automotive application focus', 'Solutions presented around automotive branding, stickering and industrial use.', Factory],
  ['Individual roll tracking', 'Inventory records support roll-level identification and stock history.', ShieldCheck],
  ['Accurate material management', 'Available quantities and remaining metres are surfaced from inventory data.', Check]
];

const navigation = [
  ['Home', 'top'],
  ['About Us', 'about'],
  ['Products', 'products'],
  ['Industries', 'industries'],
  ['Capabilities', 'capabilities'],
  ['Contact', 'contact']
];

const stockTone = { HEALTHY: 'green', LOW: 'amber', CRITICAL: 'red' };

function LandingImage({ src, alt, className = '', loading = 'lazy', width = 1200, height = 800, sizes }) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div role="img" aria-label={alt ? `${alt} (image unavailable)` : 'Decorative image unavailable'} className={`grid place-items-center bg-slate-100 text-steel ${className}`}>
        <span className="flex flex-col items-center gap-2 text-xs font-medium">
          <ImageOff className="h-6 w-6" aria-hidden="true" />
          Image unavailable
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      width={width}
      height={height}
      loading={loading}
      sizes={sizes}
      onError={() => setFailed(true)}
      className={className}
    />
  );
}

export default function LandingPage() {
  const toast = useToast();
  const [loadEnquiryProducts, setLoadEnquiryProducts] = useState(false);
  const [pendingCategory, setPendingCategory] = useState(null);
  const categoriesQuery = useQuery({
    queryKey: ['dashboard', 'landing-categories'],
    queryFn: async ({ signal }) => (await productService.categories({ signal })).data.data
  });
  const enquiryProductsQuery = useQuery({
    queryKey: ['products', 'active', 'enquiry-form'],
    queryFn: ({ signal }) => productService.listAll({ active: 'true', sortBy: 'name', sortOrder: 'asc' }, { signal }),
    enabled: loadEnquiryProducts
  });
  const inventoryProductsQuery = useQuery({
    queryKey: ['inventory', 'landing-showcase'],
    queryFn: async ({ signal }) => (await inventoryService.list({ page: 1, limit: 6, sortBy: 'name', sortOrder: 'asc' }, { signal })).data
  });
  const enquiryProducts = enquiryProductsQuery.data || [];
  const categories = categoriesQuery.data || [];
  const inventoryProducts = inventoryProductsQuery.data?.data || [];
  const [menuOpen, setMenuOpen] = useState(false);
  const [productDetail, setProductDetail] = useState(null);
  const [categoryDetail, setCategoryDetail] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [activeSection, setActiveSection] = useState('home');
  const [submittedReference, setSubmittedReference] = useState('');
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [form, setForm] = useState({
    customerName: '',
    companyName: '',
    email: '',
    phone: '',
    product: '',
    requiredQuantity: '',
    message: ''
  });

  useEffect(() => {
    const sectionIds = ['home', 'about', 'products', 'industries', 'capabilities', 'contact'];
    const updateNavigation = () => {
      const currentSection = sectionIds
        .filter((id) => document.getElementById(id)?.getBoundingClientRect().top <= 140)
        .pop();
      setActiveSection(currentSection || 'home');
    };

    updateNavigation();
    window.addEventListener('scroll', updateNavigation, { passive: true });
    return () => window.removeEventListener('scroll', updateNavigation);
  }, []);

  useEffect(() => {
    const contact = document.getElementById('contact');
    if (!contact) return undefined;
    if (typeof IntersectionObserver === 'undefined') {
      setLoadEnquiryProducts(true);
      return undefined;
    }

    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        setLoadEnquiryProducts(true);
        observer.disconnect();
      }
    }, { rootMargin: '320px 0px' });
    observer.observe(contact);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!pendingCategory || !enquiryProductsQuery.data) return;
    const product = enquiryProducts.find((item) => pendingCategory.match.some((term) => (
      `${item.name} ${item.category}`.toLowerCase().includes(term)
    )));
    setForm((current) => ({
      ...current,
      product: product?._id || '',
      message: current.message.trim() || `I am interested in ${pendingCategory.name}. Please advise on availability and specifications.`
    }));
    setPendingCategory(null);
  }, [pendingCategory, enquiryProducts, enquiryProductsQuery.data]);

  const setField = (field) => (event) => {
    setForm((current) => ({ ...current, [field]: event.target.value }));
    setErrors((current) => ({ ...current, [field]: '' }));
    setSubmitError('');
  };

  const validate = () => {
    const nextErrors = {};
    const digits = form.phone.replace(/\D/g, '').length;
    if (!form.customerName.trim()) nextErrors.customerName = 'Customer name is required';
    if (!form.companyName.trim()) nextErrors.companyName = 'Company name is required';
    if (!/^\S+@\S+\.\S+$/.test(form.email.trim())) nextErrors.email = 'Enter a valid email address';
    if (digits < 7 || digits > 15) nextErrors.phone = 'Enter a phone number containing 7 to 15 digits';
    if (!form.product) nextErrors.product = 'Select an active product';
    if (form.requiredQuantity && (!Number.isFinite(Number(form.requiredQuantity)) || Number(form.requiredQuantity) <= 0)) {
      nextErrors.requiredQuantity = 'Quantity must be greater than zero';
    }
    if (!form.message.trim()) nextErrors.message = 'Message is required';
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const submitEnquiry = async (event) => {
    event.preventDefault();
    if (!validate()) return;
    setSubmitting(true);
    setSubmittedReference('');
    setSubmitError('');
    try {
      const payload = {
        ...form,
        customerName: form.customerName.trim(),
        companyName: form.companyName.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        requiredQuantity: form.requiredQuantity ? Number(form.requiredQuantity) : undefined,
        message: form.message.trim()
      };
      const response = await enquiryService.create(payload);
      toast.success(response.data.message);
      setSubmittedReference(response.data.data.enquiryNumber);
      setForm({
        customerName: '',
        companyName: '',
        email: '',
        phone: '',
        product: '',
        requiredQuantity: '',
        message: ''
      });
    } catch (error) {
      setSubmitError(error.message);
      if (error.details?.length) {
        setErrors(Object.fromEntries(error.details.map((item) => [item.field, item.message])));
      }
      toast.error(error.message);
    } finally {
      setSubmitting(false);
    }
  };

  const closeMenu = () => setMenuOpen(false);
  const requestProduct = (product) => {
    setForm((current) => ({ ...current, product: product._id }));
    setProductDetail(null);
    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
  };
  const requestCategory = (category) => {
    setPendingCategory(category);
    setLoadEnquiryProducts(true);
    setCategoryDetail(null);
    setSubmitError('');
    document.getElementById('contact')?.scrollIntoView({ behavior: 'smooth' });
  };
  const productCategoryImage = (category = '') => {
    const normalized = category.toLowerCase();
    return productCategories.find((item) => item.match.some((term) => normalized.includes(term)))?.image || '/images/adhesive-tape-rolls.jpg';
  };
  const siteUrl = import.meta.env.VITE_SITE_URL || 'http://localhost:5173';
  const ga4Id = import.meta.env.VITE_GA4_ID;

  return (
    <>
      <Helmet>
        <title>Motobond Industries | Automotive Adhesive Tape Solutions</title>
        <meta name="description" content="Motobond Industries supplies industrial adhesive tape solutions for automotive branding, stickering and precision applications." />
        <meta property="og:title" content="Motobond Industries" />
        <meta property="og:description" content="Industrial adhesive tape products for automotive manufacturing and branding applications." />
        <meta property="og:type" content="website" />
        <meta property="og:url" content={siteUrl} />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content="Motobond Industries" />
        <meta name="twitter:description" content="Automotive adhesive tape supply and inventory solutions." />
        <link rel="canonical" href={siteUrl} />
        {import.meta.env.VITE_GSC_VERIFICATION && (
          <meta name="google-site-verification" content={import.meta.env.VITE_GSC_VERIFICATION} />
        )}
        {ga4Id && (
          <>
            <script async src={`https://www.googletagmanager.com/gtag/js?id=${ga4Id}`} />
            <script>
              {`window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());gtag('config','${ga4Id}');`}
            </script>
          </>
        )}
        <script type="application/ld+json">
          {JSON.stringify({
            '@context': 'https://schema.org',
            '@type': 'Organization',
            name: 'Motobond Industries',
            url: siteUrl,
            description: 'Automotive adhesive tape and industrial inventory solutions.'
          })}
        </script>
      </Helmet>

      <header className="fixed inset-x-0 top-0 z-50 border-b border-line bg-white text-ink shadow-sm">
        <div className="mx-auto flex h-[72px] max-w-7xl items-center justify-between px-5 lg:px-8">
          <a href="#top" className="flex shrink-0 items-center gap-3" aria-label="Motobond Industries home">
            <div className="grid h-10 w-10 place-items-center rounded-md bg-ink text-sm font-black text-white">MB</div>
            <div>
              <div className="text-sm font-bold leading-tight md:text-base">Motobond Industries</div>
              <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.16em] text-steel">Adhesive tape solutions</div>
            </div>
          </a>
          <nav className="hidden items-center gap-5 xl:flex" aria-label="Main navigation">
            {navigation.map(([label, section]) => {
              const href = section === 'top' ? '#top' : `#${section}`;
              const active = activeSection === (section === 'top' ? 'home' : section);
              return (
                <a
                  key={section}
                  href={href}
                  aria-current={active ? 'location' : undefined}
                  className={`relative py-2 text-sm font-medium text-steel transition-colors after:absolute after:inset-x-0 after:-bottom-1 after:h-0.5 after:origin-left after:bg-brand after:transition-transform ${active ? 'text-brand after:scale-x-100' : 'after:scale-x-0 hover:text-ink hover:after:scale-x-100'}`}
                >
                  {label}
                </a>
              );
            })}
          </nav>
          <div className="hidden items-center gap-1 xl:flex">
            <Link to="/employee" className="rounded-md px-3 py-2 text-sm font-semibold text-steel transition-colors hover:bg-surface hover:text-ink">Employee Portal</Link>
            <Link to="/admin" className="rounded-md px-3 py-2 text-sm font-semibold text-steel transition-colors hover:bg-surface hover:text-ink">Admin Portal</Link>
            <a href="#contact" className="ml-2 inline-flex h-10 items-center gap-2 rounded-md bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
              Request a Quote <ArrowRight className="h-4 w-4" />
            </a>
          </div>
          <button
            type="button"
            onClick={() => setMenuOpen((value) => !value)}
            className="rounded-md p-2 text-ink transition-colors hover:bg-surface xl:hidden"
            aria-expanded={menuOpen}
            aria-label="Toggle navigation"
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
        {menuOpen && (
          <nav className="border-t border-line bg-white px-5 py-4 xl:hidden" aria-label="Mobile navigation">
            {navigation.map(([label, section]) => (
              <a key={section} href={section === 'top' ? '#top' : `#${section}`} onClick={closeMenu} className="block rounded-md px-3 py-2.5 text-sm font-medium text-steel transition-colors hover:bg-surface hover:text-ink">{label}</a>
            ))}
            <a href="#contact" onClick={closeMenu} className="mt-3 inline-flex h-11 w-full items-center justify-center gap-2 rounded-md bg-brand px-4 text-sm font-semibold text-white transition-colors hover:bg-blue-800">
              Request a Quote <ArrowRight className="h-4 w-4" />
            </a>
            <div className="mt-2 grid grid-cols-2 gap-2">
              <Link to="/employee" onClick={closeMenu} className="rounded-md border border-line px-3 py-2.5 text-center text-sm font-semibold text-ink transition-colors hover:bg-surface">Employee Portal</Link>
              <Link to="/admin" onClick={closeMenu} className="rounded-md border border-line px-3 py-2.5 text-center text-sm font-semibold text-ink transition-colors hover:bg-surface">Admin Portal</Link>
            </div>
          </nav>
        )}
      </header>

      <main id="top">
        <section id="home" className="overflow-hidden bg-white pt-[72px] text-ink">
          <div className="mx-auto grid max-w-7xl items-center gap-10 px-5 py-12 md:min-h-[640px] md:grid-cols-[.9fr_1.1fr] md:gap-8 lg:px-8 lg:py-16">
            <div className="min-w-0">
              <p className="mb-5 text-xs font-bold uppercase tracking-[0.18em] text-brand">Automotive &amp; Industrial Tape Solutions</p>
              <h1 className="max-w-[540px] text-[clamp(2.45rem,4vw,3.65rem)] font-semibold leading-[1.06] tracking-[-0.04em]">
                Engineered Tape Solutions.<span className="mt-2 block text-brand">Built for Industry.</span>
              </h1>
              <p className="mt-6 max-w-[520px] text-base leading-7 text-steel md:text-lg md:leading-8">
                Motobond Industries delivers dependable adhesive tape solutions for automotive manufacturing, industrial applications and precision material requirements.
              </p>
              <div className="mt-8 flex flex-col gap-3 sm:flex-row">
                <a href="#contact" className="inline-flex h-12 items-center justify-center gap-2 rounded-md bg-brand px-5 text-sm font-semibold text-white transition-colors hover:bg-blue-800 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                  Request a Quote <ArrowRight className="h-4 w-4" />
                </a>
                <a href="#products" className="inline-flex h-12 items-center justify-center rounded-md border border-line px-5 text-sm font-semibold text-ink transition-colors hover:border-brand hover:bg-blue-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand">
                  Explore Products
                </a>
              </div>
              <div className="mt-8 flex flex-wrap gap-x-5 gap-y-3 border-t border-line pt-5 text-xs font-medium text-steel">
                {['Precision Material Supply', 'Roll-wise Tracking', 'Reliable Inventory Management'].map((indicator) => (
                  <span key={indicator} className="inline-flex items-center gap-2">
                    <Check className="h-4 w-4 shrink-0 text-brand" aria-hidden="true" />
                    {indicator}
                  </span>
                ))}
              </div>
            </div>
            <div className="relative min-w-0 pb-16">
              <div className="grid aspect-[1.12] max-h-[500px] grid-cols-2 grid-rows-2 gap-2.5 sm:gap-3">
                {[
                  [productCategories[0], 'Double-sided foam'],
                  [productCategories[1], 'Acrylic bonding'],
                  [productCategories[2], 'Masking'],
                  [productCategories[3], 'Film-backed tapes']
                ].map(([category, label]) => (
                  <figure key={category.name} className="group relative min-h-0 overflow-hidden rounded-md border border-white/10 bg-white/5">
                    <LandingImage
                      src={category.image}
                      alt={category.alt}
                      loading="eager"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                    <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-ink/85 via-transparent to-transparent" />
                    <figcaption className="absolute inset-x-0 bottom-0 p-3 text-xs font-semibold text-white sm:p-4">{label}</figcaption>
                  </figure>
                ))}
              </div>
              <div className="absolute bottom-0 left-3 right-3 border-l-2 border-brand bg-white px-4 py-3 text-ink shadow-lg sm:left-auto sm:right-0 sm:max-w-[290px]">
                <div className="text-sm font-semibold">Precision Stock Management</div>
                <div className="mt-1 text-xs leading-5 text-steel">Individual roll identification and metre-level visibility.</div>
              </div>
            </div>
          </div>
        </section>

        <section id="about" className="scroll-mt-24 bg-white px-5 py-16 md:py-20 lg:px-8">
          <div className="mx-auto grid max-w-7xl items-center gap-10 lg:grid-cols-[1fr_1fr] lg:gap-16">
            <figure className="group relative aspect-[1.18] overflow-hidden rounded-lg bg-surface">
              <LandingImage
                src="/images/adhesive-tape-rolls.jpg"
                alt="A range of adhesive tape rolls arranged as a product photograph"
                className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.03]"
              />
              <figcaption className="absolute bottom-4 left-4 bg-white/95 px-4 py-3 text-xs font-semibold uppercase tracking-wide text-ink shadow-sm">Representative adhesive tape imagery</figcaption>
            </figure>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">About Motobond Industries</p>
              <h2 className="mt-3 max-w-xl text-3xl font-semibold leading-tight tracking-tight text-ink md:text-4xl">Reliable Adhesive Solutions for Modern Industries.</h2>
              <p className="mt-5 max-w-xl text-base leading-7 text-steel">
                Motobond Industries focuses on industrial adhesive tape solutions supporting automotive branding, stickering and material application requirements.
              </p>
              <div className="mt-7 space-y-4 border-t border-line pt-6">
                {[
                  ['Multiple Tape Categories', 'Options for a range of bonding, masking and material applications.'],
                  ['Roll-Level Material Tracking', 'Individual roll records and metre-level stock visibility.'],
                  ['Reliable Material Supply', 'Inventory and supplier information organised around operational needs.']
                ].map(([title, description]) => (
                  <div key={title} className="flex gap-3">
                    <span className="mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full bg-blue-50 text-brand"><Check className="h-4 w-4" /></span>
                    <div>
                      <h3 className="text-sm font-semibold text-ink">{title}</h3>
                      <p className="mt-1 text-sm leading-6 text-steel">{description}</p>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section id="products" className="scroll-mt-24 bg-surface px-5 py-16 md:py-20 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">Product showcase</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink md:text-4xl">Our Industrial Tape Solutions</h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-steel md:text-base">Explore adhesive tape categories for automotive and industrial applications.</p>
              <p className="mt-2 text-xs leading-5 text-steel">Category photographs are representative; confirm product specifications and availability through the enquiry form.</p>
            </div>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {productCategories.map((category, index) => (
                <Card key={category.name} className="group flex flex-col overflow-hidden p-0 transition duration-200 hover:-translate-y-1">
                  <figure className="relative aspect-[16/10] overflow-hidden bg-slate-100">
                    <LandingImage
                      src={category.image}
                      alt={category.alt}
                      width="1200"
                      height="750"
                      sizes="(min-width: 1280px) 390px, (min-width: 640px) 50vw, 100vw"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                    <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-3 bg-gradient-to-t from-ink/70 to-transparent p-4 pt-12 text-white">
                      <span className="text-[10px] font-bold uppercase tracking-[0.16em]">{category.tag}</span>
                      <span className="text-xs font-semibold text-white/75">0{index + 1}</span>
                    </div>
                  </figure>
                  <div className="flex flex-1 flex-col p-5">
                    <h3 className="text-base font-semibold text-ink">{category.name}</h3>
                    <p className="mt-2 flex-1 text-sm leading-6 text-steel">{category.description}</p>
                    <div className="mt-5 grid grid-cols-2 gap-2">
                      <Button type="button" variant="secondary" className="w-full px-2 text-xs sm:text-sm" onClick={() => setCategoryDetail(category)}>View Details</Button>
                      <Button type="button" className="w-full px-2 text-xs sm:text-sm" onClick={() => requestCategory(category)}>Request Enquiry</Button>
                    </div>
                  </div>
                </Card>
              ))}
            </div>

            <div className="mt-16 border-t border-line pt-10">
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">Live inventory</p>
                  <h3 className="mt-2 text-xl font-semibold text-ink">Available product lines</h3>
                  <p className="mt-1 text-sm text-steel">Stock counts and specifications below are loaded from the Motobond inventory.</p>
                </div>
                {inventoryProductsQuery.data?.pagination && (
                  <span className="text-xs font-semibold text-steel">{inventoryProductsQuery.data.pagination.total} active products</span>
                )}
              </div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                {inventoryProductsQuery.isLoading ? (
                  Array.from({ length: 3 }, (_, index) => <Card key={index} className="overflow-hidden p-0"><Skeleton className="aspect-[16/9] w-full rounded-none" /><div className="space-y-3 p-5"><Skeleton className="h-5 w-2/3" /><Skeleton className="h-4 w-1/2" /><Skeleton className="h-10 w-full" /></div></Card>)
                ) : inventoryProductsQuery.error ? (
                  <div className="sm:col-span-2 xl:col-span-3"><ErrorState message={inventoryProductsQuery.error.message} onRetry={inventoryProductsQuery.refetch} /></div>
                ) : inventoryProducts.length ? inventoryProducts.map((product) => (
                  <Card key={product._id} className="group overflow-hidden p-0">
                    <div className="relative aspect-[16/9] overflow-hidden bg-[#edf1f5]">
                      <LandingImage
                        src={productCategoryImage(product.category)}
                        alt={`Representative ${product.category} adhesive tape imagery`}
                        width="1200"
                        height="675"
                        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <Badge tone={stockTone[product.stockStatus] || 'slate'} className="absolute right-4 top-4">
                        {product.stockStatus === 'CRITICAL' ? 'Critical' : product.stockStatus === 'LOW' ? 'Low stock' : 'Healthy'}
                      </Badge>
                    </div>
                    <div className="p-5">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="truncate text-base font-bold text-ink">{product.name}</h3>
                          <p className="mt-1 text-xs font-semibold text-steel">{product.sku} <span className="mx-1 text-slate-300">/</span> {product.category}</p>
                        </div>
                        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-slate-100 text-brand"><Boxes className="h-4 w-4" /></span>
                      </div>
                      <div className="mt-5 grid grid-cols-2 divide-x divide-line rounded-lg border border-line py-3">
                        <div className="px-3">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-steel">Available rolls</p>
                          <p className="mt-1 text-lg font-bold tabular-nums text-ink">{Number(product.availableRollCount || 0).toLocaleString()}</p>
                        </div>
                        <div className="px-3">
                          <p className="text-[10px] font-bold uppercase tracking-wide text-steel">Available stock</p>
                          <p className="mt-1 text-lg font-bold tabular-nums text-ink">{Number(product.availableMetres || 0).toLocaleString()} <span className="text-xs font-semibold text-steel">m</span></p>
                        </div>
                      </div>
                      <div className="mt-4 flex items-center justify-between text-xs text-steel">
                        <span>Standard roll: {Number(product.standardRollLength).toLocaleString()} m</span>
                        {product.latestVendorName && <span className="max-w-[45%] truncate">Last supplier: {product.latestVendorName}</span>}
                      </div>
                      <Button type="button" variant="secondary" className="mt-4 w-full" onClick={() => setProductDetail(product)}>View product details</Button>
                    </div>
                  </Card>
                )) : (
                  <div className="sm:col-span-2 xl:col-span-3"><EmptyState title="No products currently available" description="Live product listings will appear here when active inventory is available." /></div>
                )}
              </div>
            </div>

            <div className="mt-12 border-t border-line pt-8">
              <h3 className="text-lg font-semibold text-ink">Active categories in the live catalog</h3>
              <p className="mt-1 text-sm text-steel">Current product families and counts from the backend.</p>
              {categoriesQuery.isLoading ? (
                <div className="mt-4 flex flex-wrap gap-2">{Array.from({ length: 4 }, (_, index) => <Skeleton key={index} className="h-9 w-36 rounded-full" />)}</div>
              ) : categoriesQuery.error ? (
                <div className="mt-4"><ErrorState message={categoriesQuery.error.message} onRetry={categoriesQuery.refetch} /></div>
              ) : categories.length ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {categories.map((item) => (
                    <span key={item.category} className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-2 text-xs font-semibold text-ink">
                      {item.category}<span className="text-steel">{item.productCount}</span>
                    </span>
                  ))}
                </div>
              ) : <p className="mt-4 text-sm text-steel">No active product categories are currently listed.</p>}
            </div>
          </div>
        </section>

        <section id="industries" className="scroll-mt-24 bg-white px-5 py-16 md:py-20 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-3xl">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">Industries we serve</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink md:text-4xl">Material support for connected manufacturing.</h2>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-steel">Adhesive tape categories and inventory visibility for automotive and industrial operations.</p>
            </div>
            <div className="mt-8 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
              {industries.map((industry, index) => (
                <article key={industry.name} className="group overflow-hidden rounded-lg border border-line bg-white transition duration-200 hover:-translate-y-1 hover:shadow-card">
                  <figure className="relative aspect-[4/3] overflow-hidden bg-slate-100">
                    <LandingImage
                      src={industry.image}
                      alt={industry.alt}
                      width="1000"
                      height="750"
                      className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink/70 via-transparent to-transparent" />
                    <figcaption className="absolute bottom-3 left-3 text-xs font-bold uppercase tracking-[0.14em] text-white">0{index + 1}</figcaption>
                  </figure>
                  <div className="p-4">
                    <h3 className="text-base font-semibold leading-6 text-ink">{industry.name}</h3>
                    <p className="mt-2 text-sm leading-6 text-steel">{industry.description}</p>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="applications" className="bg-ink px-5 py-16 text-white md:py-20 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
              <div className="max-w-2xl">
                <p className="text-xs font-bold uppercase tracking-[0.18em] text-blue-200">Application focus</p>
                <h2 className="mt-3 text-3xl font-semibold tracking-tight md:text-4xl">Where Precision Adhesion Matters</h2>
              </div>
              <p className="max-w-md text-sm leading-6 text-slate-300">Explore representative materials and environments across automotive and industrial applications.</p>
            </div>
            <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-3 md:gap-4">
              {applications.map(([label, image, alt]) => (
                <figure key={label} className="group relative aspect-[4/3] overflow-hidden rounded-md bg-slate-800">
                  <LandingImage
                    src={image}
                    alt={alt}
                    width="900"
                    height="675"
                    className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-[1.04]"
                  />
                  <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-ink/90 via-ink/10 to-transparent" />
                  <figcaption className="absolute inset-x-0 bottom-0 p-3 text-xs font-semibold leading-5 text-white sm:p-4 sm:text-sm">{label}</figcaption>
                </figure>
              ))}
            </div>
          </div>
        </section>

        <section id="capabilities" className="scroll-mt-24 bg-surface px-5 py-16 md:py-20 lg:px-8">
          <div className="mx-auto grid max-w-7xl gap-10 lg:grid-cols-[.8fr_1.2fr] lg:items-start lg:gap-16">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">Operational capabilities</p>
              <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-tight text-ink md:text-4xl">Designed Around Your Material Requirements</h2>
              <p className="mt-4 text-sm leading-7 text-steel">Clear product specifications and organised inventory data help teams evaluate tape requirements and stock availability.</p>
              <div className="mt-7 overflow-hidden rounded-lg bg-ink">
                <LandingImage
                  src="/images/industrial-warehouse.jpg"
                  alt="Organised industrial warehouse shelving and material inventory"
                  width="1200"
                  height="800"
                  className="aspect-[16/10] w-full object-cover opacity-90"
                />
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              {capabilities.map(([title, description, Icon], index) => (
                <Card key={title} className="p-5">
                  <div className="flex items-start justify-between gap-3">
                    <span className="grid h-10 w-10 place-items-center rounded-md bg-blue-50 text-brand"><Icon className="h-5 w-5" /></span>
                    <span className="text-xs font-semibold text-slate-400">0{index + 1}</span>
                  </div>
                  <h3 className="mt-4 text-sm font-semibold text-ink">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-steel">{description}</p>
                </Card>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-white px-5 py-16 md:py-20 lg:px-8">
          <div className="mx-auto max-w-7xl">
            <div className="max-w-2xl">
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">Why Motobond Industries</p>
              <h2 className="mt-3 text-3xl font-semibold tracking-tight text-ink md:text-4xl">Dependable material choices, clearly managed.</h2>
            </div>
            <div className="mt-8 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              {reasons.map(([title, description, Icon]) => (
                <article key={title} className="border-t-2 border-brand py-5">
                  <Icon className="h-6 w-6 text-brand" aria-hidden="true" />
                  <h3 className="mt-4 text-base font-semibold text-ink">{title}</h3>
                  <p className="mt-2 text-sm leading-6 text-steel">{description}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="contact" className="scroll-mt-24 bg-surface px-5 py-16 md:py-20 lg:px-8">
          <div className="mx-auto grid max-w-7xl gap-8 lg:grid-cols-[.72fr_1.28fr]">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-brand">Customer enquiry</p>
              <h2 className="mt-3 text-3xl font-semibold leading-tight tracking-tight text-ink md:text-4xl">Looking for the Right Adhesive Tape Solution?</h2>
              <p className="mt-5 max-w-md text-sm leading-7 text-steel">Tell us your material requirements. Our team can review your enquiry.</p>
              <div className="mt-8 space-y-4">
                <div className="flex items-start gap-3 text-sm font-semibold leading-6 text-ink"><Mail className="mt-0.5 h-5 w-5 shrink-0 text-brand" /> Use the form to share product, application and supply requirements.</div>
              </div>
            </div>
            <Card className="p-5 md:p-7">
              <form onSubmit={submitEnquiry} noValidate>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Input id="customerName" label="Customer name" value={form.customerName} onChange={setField('customerName')} error={errors.customerName} placeholder="Your name" maxLength={100} required />
                  <Input id="companyName" label="Company name" value={form.companyName} onChange={setField('companyName')} error={errors.companyName} placeholder="Company name" maxLength={160} required />
                  <Input id="email" label="Email address" type="email" value={form.email} onChange={setField('email')} error={errors.email} placeholder="name@company.com" maxLength={160} required />
                  <Input id="phone" label="Phone number" type="tel" value={form.phone} onChange={setField('phone')} error={errors.phone} placeholder="+91 98765 43210" maxLength={30} required />
                  <div>
                    <label className="label" htmlFor="enquiry-product">Product interested in</label>
                    <select id="enquiry-product" className={`field ${errors.product ? 'border-red-400' : ''}`} value={form.product} onChange={setField('product')} disabled={enquiryProductsQuery.isLoading || !enquiryProducts.length} required>
                      <option value="">{enquiryProductsQuery.isLoading ? 'Loading active products...' : 'Select a product'}</option>
                      {enquiryProducts.map((product) => <option key={product._id} value={product._id}>{product.name} ({product.sku})</option>)}
                    </select>
                    {errors.product && <p className="mt-1 text-xs font-medium text-red-600">{errors.product}</p>}
                    {enquiryProductsQuery.error && <p className="mt-1 text-xs font-medium text-red-600">{enquiryProductsQuery.error.message}</p>}
                    {enquiryProductsQuery.data && !enquiryProductsQuery.isLoading && !enquiryProductsQuery.error && !enquiryProducts.length && <p className="mt-1 text-xs text-steel">No active products are currently available.</p>}
                  </div>
                  <Input id="requiredQuantity" label="Required quantity (optional)" type="number" min="0.01" step="any" value={form.requiredQuantity} onChange={setField('requiredQuantity')} error={errors.requiredQuantity} placeholder="e.g. 20" />
                </div>
                <div className="mt-4">
                  <label className="label" htmlFor="message">Message</label>
                  <textarea id="message" value={form.message} onChange={setField('message')} rows="5" maxLength={2000} required className={`field resize-y ${errors.message ? 'border-red-400' : ''}`} placeholder="Tell us about the tape type, width, quantity or application..." />
                  {errors.message && <p className="mt-1 text-xs font-medium text-red-600">{errors.message}</p>}
                </div>
                {submittedReference && <p className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800" role="status">Your enquiry was submitted successfully. Reference: {submittedReference}</p>}
                {submitError && <p className="mt-4 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700" role="alert">{submitError}</p>}
                <Button type="submit" size="lg" disabled={submitting || enquiryProductsQuery.isLoading || !enquiryProducts.length} className="mt-5 w-full sm:w-auto">
                  {submitting ? 'Submitting...' : 'Send enquiry'}
                </Button>
              </form>
            </Card>
          </div>
        </section>
      </main>

      <footer className="bg-ink px-5 py-12 text-white lg:px-8">
        <div className="mx-auto grid max-w-7xl gap-8 sm:grid-cols-2 lg:grid-cols-[1.4fr_.8fr_1fr_auto]">
          <div>
            <a href="#top" className="inline-flex items-center gap-3" aria-label="Motobond Industries home">
              <span className="grid h-10 w-10 place-items-center rounded-md bg-white text-sm font-black text-ink">MB</span>
              <span className="font-semibold">Motobond Industries</span>
            </a>
            <p className="mt-4 max-w-sm text-sm leading-6 text-slate-300">Industrial adhesive tape solutions for automotive branding, stickering and material applications.</p>
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-blue-200">Quick navigation</h2>
            <div className="mt-4 grid gap-2">
              {navigation.map(([label, section]) => (
                <a key={section} href={section === 'top' ? '#top' : `#${section}`} className="w-fit text-sm text-slate-300 transition-colors hover:text-white">{label}</a>
              ))}
            </div>
          </div>
          <div>
            <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-blue-200">Tape categories</h2>
            <div className="mt-4 grid gap-2">
              {productCategories.map((category) => (
                <a key={category.name} href="#products" className="w-fit text-sm text-slate-300 transition-colors hover:text-white">{category.name}</a>
              ))}
            </div>
          </div>
          <div className="flex flex-col items-start gap-2">
            <Link to="/employee" className="rounded-md border border-white/20 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-white/10">Employee Portal</Link>
            <Link to="/admin" className="rounded-md bg-brand px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-blue-700">Admin Portal</Link>
          </div>
        </div>
        <div className="mx-auto mt-10 max-w-7xl border-t border-white/10 pt-5 text-xs text-slate-400">
          © {new Date().getFullYear()} Motobond Industries. All rights reserved.
        </div>
      </footer>

      <Modal open={Boolean(categoryDetail)} title={categoryDetail?.name || 'Tape category details'} onClose={() => setCategoryDetail(null)}>
        {categoryDetail && (
          <div className="space-y-5">
            <figure className="aspect-[16/9] overflow-hidden rounded-lg bg-slate-100">
              <LandingImage src={categoryDetail.image} alt={categoryDetail.alt} className="h-full w-full object-cover" />
            </figure>
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand">{categoryDetail.tag}</p>
              <p className="mt-2 text-sm leading-6 text-steel">{categoryDetail.description}</p>
              <p className="mt-3 text-xs leading-5 text-steel">Representative category imagery. Confirm the exact grade and availability through an enquiry.</p>
            </div>
            <Button type="button" className="w-full sm:w-auto" onClick={() => requestCategory(categoryDetail)}>Request an Enquiry <ArrowRight className="h-4 w-4" /></Button>
          </div>
        )}
      </Modal>

      <Modal open={Boolean(productDetail)} title={productDetail?.name || 'Product details'} onClose={() => setProductDetail(null)}>
        {productDetail && (
          <div className="space-y-5">
            <div className="aspect-[16/9] overflow-hidden rounded-lg bg-[#edf1f5]">
              <LandingImage src={productCategoryImage(productDetail.category)} alt={`Representative ${productDetail.category} adhesive tape imagery`} className="h-full w-full object-cover" />
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge tone={stockTone[productDetail.stockStatus] || 'slate'}>{productDetail.stockStatus === 'CRITICAL' ? 'Critical' : productDetail.stockStatus === 'LOW' ? 'Low stock' : 'Healthy'}</Badge>
              <span className="text-xs font-semibold text-steel">{productDetail.sku} · {productDetail.category}</span>
            </div>
            <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              {[
                ['Brand', productDetail.brand],
                ['Width', `${productDetail.width} mm`],
                ['Thickness', `${productDetail.thickness} μm`],
                ['Standard roll', `${productDetail.standardRollLength} m`],
                ['Available rolls', Number(productDetail.availableRollCount || 0).toLocaleString()],
                ['Available metres', `${Number(productDetail.availableMetres || 0).toLocaleString()} m`]
              ].map(([label, value]) => (
                <div key={label} className="rounded-lg border border-line p-3">
                  <dt className="text-[10px] font-bold uppercase tracking-wide text-steel">{label}</dt>
                  <dd className="mt-1 font-semibold text-ink">{value || '—'}</dd>
                </div>
              ))}
            </dl>
            {productDetail.latestVendorName && <p className="text-sm text-steel">Most recent supplier: <span className="font-semibold text-ink">{productDetail.latestVendorName}</span></p>}
            <Button type="button" className="w-full sm:w-auto" onClick={() => requestProduct(productDetail)}>Request a quotation <ArrowRight className="h-4 w-4" /></Button>
          </div>
        )}
      </Modal>
    </>
  );
}
