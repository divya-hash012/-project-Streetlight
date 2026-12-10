import {
  AlertCircle,
  Camera,
  CheckCircle2,
  Copy,
  Cpu,
  FileCheck2,
  Lock,
  Send,
  Trash2,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  COMPLAINT_CATEGORIES,
  type AuthUser,
  type ComplaintCategory,
  type ComplaintPriority,
  type ComplaintRecord,
  type PoleDuplicateInfo,
} from '../shared/types';
import { InteractiveMapPicker } from '../components/InteractiveMapPicker';
import type { AppRoute } from '../components/Navbar';
import { PriorityIndicator, StatusIndicator } from '../components/StatusBadge';
import { api } from '../lib/api';

interface RegisterComplaintPageProps {
  user: AuthUser | null;
  onNavigate: (route: AppRoute) => void;
  onRequireLogin: (mode?: 'login' | 'register') => void;
  onComplaintCreated: () => void;
  onTrackCreated: (complaintId: string) => void;
}

function estimateSmartPriority(
  category: ComplaintCategory,
  location: string,
  description: string
): { priority: ComplaintPriority; slaHours: number; reason: string } {
  const combined = `${location} ${description}`.toLowerCase();
  const safetyKeywords = [
    'spark',
    'fire',
    'exposed wire',
    'live wire',
    'shock',
    'fallen',
    'leaning',
    'crash',
    'school',
    'hospital',
    'crosswalk',
    'intersection',
    'highway',
    'short circuit',
  ];
  const matchedKeyword = safetyKeywords.find((kw) => combined.includes(kw));

  if (
    category === 'Electrical wiring problem' ||
    category === 'Damaged streetlight pole' ||
    matchedKeyword
  ) {
    return {
      priority: 'HIGH',
      slaHours: 12,
      reason: matchedKeyword
        ? `Safety-critical location/keyword detected ("${matchedKeyword}").`
        : `${category} requires priority electrical crew dispatch.`,
    };
  }

  if (category === 'Streetlight not working' || category === 'Streetlight flickering') {
    return {
      priority: 'MEDIUM',
      slaHours: 24,
      reason: 'Active lighting outage queued for next maintenance cycle.',
    };
  }

  return {
    priority: 'STANDARD',
    slaHours: 48,
    reason: 'Scheduled inspection and luminaire calibration window.',
  };
}

function compressImageIfNeeded(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read the selected image file.'));
    reader.onload = () => {
      const result = reader.result;
      if (typeof result !== 'string') {
        reject(new Error('Invalid file data.'));
        return;
      }

      const isSupportedMime = ['image/jpeg', 'image/png', 'image/webp'].includes(file.type);
      if (isSupportedMime && result.length <= 360_000) {
        resolve(result);
        return;
      }

      const img = new Image();
      img.onerror = () => {
        if (isSupportedMime && result.length <= 420_000) {
          resolve(result);
        } else {
          reject(new Error('Please upload a JPEG, PNG, or WebP image file under 5 MB.'));
        }
      };
      img.onload = () => {
        const attempts: Array<{ maxDim: number; quality: number }> = [
          { maxDim: 1024, quality: 0.78 },
          { maxDim: 800, quality: 0.72 },
          { maxDim: 640, quality: 0.62 },
        ];

        for (const { maxDim, quality } of attempts) {
          let { width, height } = img;
          if (width > maxDim || height > maxDim) {
            if (width > height) {
              height = Math.round((height * maxDim) / width);
              width = maxDim;
            } else {
              width = Math.round((width * maxDim) / height);
              height = maxDim;
            }
          }
          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(result.slice(0, 420_000));
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const encoded = canvas.toDataURL('image/jpeg', quality);
          if (encoded.length <= 380_000 || quality === 0.62) {
            resolve(encoded);
            return;
          }
        }
      };
      img.src = result;
    };
    reader.readAsDataURL(file);
  });
}

export function RegisterComplaintPage({
  user,
  onNavigate,
  onRequireLogin,
  onComplaintCreated,
  onTrackCreated,
}: RegisterComplaintPageProps) {
  const [mobile, setMobile] = useState(user?.mobile ?? '');
  const [poleNumber, setPoleNumber] = useState('');
  const [location, setLocation] = useState('');
  const [category, setCategory] = useState<ComplaintCategory>('Streetlight not working');
  const [description, setDescription] = useState('');
  const [latitude, setLatitude] = useState('');
  const [longitude, setLongitude] = useState('');
  const [imageData, setImageData] = useState<string | null>(null);
  const [imageName, setImageName] = useState<string | null>(null);
  const [currentTime, setCurrentTime] = useState(() => new Date().toLocaleString());

  const [poleCheck, setPoleCheck] = useState<PoleDuplicateInfo | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedComplaint, setSubmittedComplaint] = useState<ComplaintRecord | null>(null);
  const [copied, setCopied] = useState(false);
  const errorBannerRef = useRef<HTMLDivElement | null>(null);

  const smartEstimate = useMemo(
    () => estimateSmartPriority(category, location, description),
    [category, location, description]
  );

  useEffect(() => {
    if (user?.mobile) {
      setMobile(user.mobile);
    }
  }, [user]);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setCurrentTime(new Date().toLocaleString());
    }, 30000);
    return () => window.clearInterval(timer);
  }, []);

  // Smart duplicate pole detection
  useEffect(() => {
    if (!user || user.role !== 'citizen') return;
    const trimmed = poleNumber.trim();
    if (trimmed.length < 1) {
      setPoleCheck(null);
      return;
    }

    const timer = window.setTimeout(() => {
      api
        .checkPoleDuplicate(trimmed)
        .then((info) => setPoleCheck(info))
        .catch(() => setPoleCheck(null));
    }, 350);

    return () => window.clearTimeout(timer);
  }, [poleNumber, user]);

  if (!user || user.role !== 'citizen') {
    return (
      <div className="min-h-[calc(100vh-14rem)] bg-slate-50 py-16 px-4 sm:px-6 lg:px-8">
        <div className="max-w-lg mx-auto bg-white border border-slate-200 rounded-2xl p-8 text-center space-y-5">
          <div className="h-12 w-12 rounded-xl bg-gradient-to-br from-blue-700 to-violet-700 text-white flex items-center justify-center mx-auto">
            <Lock className="h-6 w-6" aria-hidden="true" />
          </div>
          <h1 className="text-2xl font-bold text-slate-900">
            Sign in to Register a Complaint
          </h1>
          <p className="text-sm text-slate-600 leading-relaxed">
            To link fault reports to your account and keep your complaint history private, please
            sign in or create a citizen account first.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-3">
            <button
              type="button"
              onClick={() => onRequireLogin('login')}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-600 rounded-lg transition-colors cursor-pointer"
            >
              Citizen Login
            </button>
            <button
              type="button"
              onClick={() => onRequireLogin('register')}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors cursor-pointer"
            >
              Register New Account
            </button>
            <button
              type="button"
              onClick={() => onNavigate('home')}
              className="px-5 py-2.5 text-sm font-semibold text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              Back to Home
            </button>
          </div>
        </div>
      </div>
    );
  }

  const showError = (message: string) => {
    setError(message);
    window.setTimeout(() => {
      errorBannerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 30);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    setError(null);
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type && !file.type.startsWith('image/')) {
      showError('Please upload a valid image file (JPEG, PNG, or WebP).');
      return;
    }

    try {
      const optimized = await compressImageIfNeeded(file);
      setImageData(optimized);
      setImageName(file.name);
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to process image.');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanedMobile = mobile.replace(/[\s().-]/g, '').trim();
    if (!/^\+?[0-9]{7,15}$/.test(cleanedMobile)) {
      showError('Please enter a valid 7 to 15 digit mobile number.');
      return;
    }
    if (poleNumber.trim().length < 1) {
      showError('Please enter the streetlight pole number.');
      return;
    }
    if (location.trim().length < 2) {
      showError('Please enter the streetlight location or area name.');
      return;
    }
    if (description.trim().length < 3) {
      showError('Please enter a short description of the problem (at least 3 characters).');
      return;
    }

    const latParsed = latitude.trim() ? Number.parseFloat(latitude) : null;
    const lngParsed = longitude.trim() ? Number.parseFloat(longitude) : null;

    if (latParsed !== null && (!Number.isFinite(latParsed) || latParsed < -90 || latParsed > 90)) {
      showError('Latitude must be a valid number between -90 and 90.');
      return;
    }
    if (lngParsed !== null && (!Number.isFinite(lngParsed) || lngParsed < -180 || lngParsed > 180)) {
      showError('Longitude must be a valid number between -180 and 180.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await api.submitComplaint({
        mobile: cleanedMobile,
        poleNumber: poleNumber.trim().toUpperCase(),
        location: location.trim(),
        category,
        description: description.trim(),
        imageData,
        latitude: latParsed,
        longitude: lngParsed,
      });
      setSubmittedComplaint(res.complaint);
      onComplaintCreated();
    } catch (err) {
      showError(err instanceof Error ? err.message : 'Unable to submit complaint.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleResetForm = () => {
    setSubmittedComplaint(null);
    setPoleNumber('');
    setLocation('');
    setCategory('Streetlight not working');
    setDescription('');
    setLatitude('');
    setLongitude('');
    setImageData(null);
    setImageName(null);
    setPoleCheck(null);
    setError(null);
  };

  const handleCopyId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      // Clipboard blocked in restricted frame
    }
  };

  if (submittedComplaint) {
    return (
      <div className="min-h-[calc(100vh-14rem)] bg-slate-50 py-14 px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl mx-auto bg-white border border-slate-200 rounded-2xl p-8 sm:p-10 space-y-6">
          <div className="flex items-start gap-4">
            <div className="h-12 w-12 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center shrink-0">
              <CheckCircle2 className="h-6 w-6 text-emerald-600" aria-hidden="true" />
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                Complaint Submitted Successfully
              </h1>
              <p className="text-sm text-slate-600 mt-1">
                Your streetlight fault report has been saved and queued for municipal review.
              </p>
            </div>
          </div>

          <div className="bg-gradient-to-r from-blue-900 to-violet-900 text-white rounded-xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <p className="text-xs text-blue-100">Generated Complaint ID</p>
              <p className="font-mono text-2xl font-bold text-violet-200 tabular-nums mt-1">
                {submittedComplaint.complaintId}
              </p>
            </div>
            <button
              type="button"
              onClick={() => handleCopyId(submittedComplaint.complaintId)}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/20 rounded-lg transition-colors cursor-pointer self-start sm:self-auto"
            >
              <Copy className="h-3.5 w-3.5" aria-hidden="true" />
              <span>{copied ? 'Copied' : 'Copy ID'}</span>
            </button>
          </div>

          <dl className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm border-t border-b border-slate-200 py-5">
            <div>
              <dt className="text-xs text-slate-500">Current Status</dt>
              <dd className="mt-1">
                <StatusIndicator status={submittedComplaint.status} />
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Assigned Priority & SLA</dt>
              <dd className="mt-1 flex items-center gap-2">
                <PriorityIndicator priority={submittedComplaint.priority} />
                <span className="text-xs text-slate-500 font-mono tabular-nums">
                  ({submittedComplaint.slaHours}h target)
                </span>
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Pole Number</dt>
              <dd className="mt-1 font-mono font-semibold text-slate-900 tabular-nums">
                {submittedComplaint.poleNumber}
              </dd>
            </div>
            <div>
              <dt className="text-xs text-slate-500">Submitted Timestamp</dt>
              <dd className="mt-1 font-mono text-xs text-slate-700 tabular-nums">
                {new Date(submittedComplaint.createdAt).toLocaleString()}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onTrackCreated(submittedComplaint.complaintId)}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-violet-600 hover:bg-violet-500 rounded-lg transition-colors cursor-pointer"
            >
              Track This Complaint
            </button>
            <button
              type="button"
              onClick={() => onNavigate('dashboard')}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-700 hover:bg-blue-600 rounded-lg transition-colors cursor-pointer"
            >
              Go to Dashboard
            </button>
            <button
              type="button"
              onClick={handleResetForm}
              className="px-5 py-2.5 text-sm font-semibold text-slate-700 border border-slate-300 hover:bg-slate-50 rounded-lg transition-colors cursor-pointer"
            >
              Report Another Fault
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[calc(100vh-14rem)] bg-slate-50 py-10 px-4 sm:px-6 lg:px-8">
      <div className="max-w-4xl mx-auto space-y-6">
        <div className="space-y-2">
          <p className="text-xs font-semibold text-violet-700">Citizen Fault Reporting Form</p>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">
            Register a Streetlight Complaint
          </h1>
          <p className="text-sm text-slate-600">
            Provide the pole identifier, problem category, photo evidence, and GPS location. Our
            smart triage engine checks for duplicate active pole reports and assigns safety priority
            automatically.
          </p>
        </div>

        <form
          onSubmit={handleSubmit}
          className="bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 space-y-8"
          noValidate
        >
          {error && (
            <div
              ref={errorBannerRef}
              role="alert"
              className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-800"
            >
              {error}
            </div>
          )}

          {/* Reporter Details (Auto-populated) */}
          <fieldset className="space-y-4">
            <legend className="text-base font-semibold text-slate-900 pb-2 border-b border-slate-200 w-full">
              01. Citizen Contact Information
            </legend>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label htmlFor="cmp-name" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  User Name
                </label>
                <input
                  id="cmp-name"
                  type="text"
                  value={user.fullName}
                  readOnly
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-100 text-slate-700 border border-slate-200 rounded-lg cursor-not-allowed"
                />
              </div>

              <div>
                <label htmlFor="cmp-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Registered Email
                </label>
                <input
                  id="cmp-email"
                  type="email"
                  value={user.email}
                  readOnly
                  className="w-full px-3.5 py-2.5 text-sm bg-slate-100 text-slate-700 border border-slate-200 rounded-lg cursor-not-allowed"
                />
              </div>

              <div>
                <label htmlFor="cmp-mobile" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Mobile Number
                </label>
                <input
                  id="cmp-mobile"
                  type="tel"
                  required
                  value={mobile}
                  onChange={(e) => setMobile(e.target.value)}
                  className="w-full px-3.5 py-2.5 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
              </div>
            </div>
          </fieldset>

          {/* Fault & Pole Details */}
          <fieldset className="space-y-4">
            <legend className="text-base font-semibold text-slate-900 pb-2 border-b border-slate-200 w-full">
              02. Streetlight Fault Details
            </legend>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cmp-pole" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Streetlight Pole Number
                </label>
                <input
                  id="cmp-pole"
                  type="text"
                  required
                  value={poleNumber}
                  onChange={(e) => setPoleNumber(e.target.value)}
                  placeholder="e.g., SL-402B"
                  className="w-full px-3.5 py-2.5 text-sm font-mono uppercase border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
                {poleCheck?.exists && (
                  <div className="mt-2 rounded-lg bg-blue-50 border border-blue-200 px-3 py-2 text-xs text-blue-900 flex items-start gap-2">
                    <AlertCircle className="h-4 w-4 text-blue-700 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      Smart Check: {poleCheck.activeCount} active report already logged for this
                      pole ({poleCheck.latestComplaintId} · {poleCheck.latestStatus}). You can
                      still submit additional details if needed.
                    </span>
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="cmp-category" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Complaint Category
                </label>
                <select
                  id="cmp-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value as ComplaintCategory)}
                  className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600"
                >
                  {COMPLAINT_CATEGORIES.map((cat) => (
                    <option key={cat} value={cat}>
                      {cat}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div className="sm:col-span-2">
                <label htmlFor="cmp-location" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Streetlight Location or Area Name
                </label>
                <input
                  id="cmp-location"
                  type="text"
                  required
                  value={location}
                  onChange={(e) => setLocation(e.target.value)}
                  placeholder="e.g., Elm Street Crosswalk, Near Station Square"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
              </div>

              <div>
                <label htmlFor="cmp-datetime" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Date & Time
                </label>
                <input
                  id="cmp-datetime"
                  type="text"
                  value={currentTime}
                  readOnly
                  className="w-full px-3.5 py-2.5 text-xs font-mono tabular-nums bg-slate-100 text-slate-700 border border-slate-200 rounded-lg cursor-not-allowed"
                />
              </div>
            </div>

            <div>
              <label htmlFor="cmp-description" className="block text-xs font-semibold text-slate-700 mb-1.5">
                Description of the Problem
              </label>
              <textarea
                id="cmp-description"
                rows={4}
                required
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Describe what you observed (e.g., fixture completely dark since last evening, exposed wiring panel, intermittent flicker)..."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600"
              />
            </div>

            {/* Smart Auto-Priority Assessment Box */}
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="flex items-start gap-2.5">
                <Cpu className="h-4 w-4 text-violet-700 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <p className="text-xs font-semibold text-slate-900">
                    Smart Priority & Target Response Window
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">{smartEstimate.reason}</p>
                </div>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <PriorityIndicator priority={smartEstimate.priority} />
                <span className="text-xs font-mono text-slate-600 tabular-nums">
                  {smartEstimate.slaHours}h SLA
                </span>
              </div>
            </div>
          </fieldset>

          {/* Photo Evidence */}
          <fieldset className="space-y-4">
            <legend className="text-base font-semibold text-slate-900 pb-2 border-b border-slate-200 w-full">
              03. Fault Photograph (Optional · Smart Compression)
            </legend>

            {!imageData ? (
              <label className="flex flex-col items-center justify-center border-2 border-dashed border-slate-300 hover:border-violet-600 rounded-xl p-6 text-center cursor-pointer transition-colors bg-slate-50/70">
                <Camera className="h-7 w-7 text-slate-500 mb-2" aria-hidden="true" />
                <span className="text-sm font-semibold text-slate-800">
                  Upload an image of the faulty streetlight
                </span>
                <span className="text-xs text-slate-500 mt-1">
                  JPEG, PNG, or WebP · large mobile photos are optimized automatically
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleFileChange}
                  className="sr-only"
                />
              </label>
            ) : (
              <div className="border border-slate-200 rounded-xl p-4 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 bg-slate-50">
                <div className="flex items-center gap-4">
                  <img
                    src={imageData}
                    alt="Uploaded faulty streetlight preview"
                    className="h-20 w-24 object-cover rounded-lg border border-slate-200"
                  />
                  <div>
                    <p className="text-xs font-semibold text-slate-900 inline-flex items-center gap-1.5">
                      <FileCheck2 className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                      <span>{imageName ?? 'Attached photograph'}</span>
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">Optimized and ready for submission</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setImageData(null);
                    setImageName(null);
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50 border border-red-200 rounded-lg transition-colors cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Remove</span>
                </button>
              </div>
            )}
          </fieldset>

          {/* GPS & Map Picker */}
          <fieldset className="space-y-4">
            <legend className="text-base font-semibold text-slate-900 pb-2 border-b border-slate-200 w-full">
              04. GPS Coordinates & Map Pin
            </legend>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label htmlFor="cmp-lat" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Latitude
                </label>
                <input
                  id="cmp-lat"
                  type="text"
                  value={latitude}
                  onChange={(e) => setLatitude(e.target.value)}
                  placeholder="e.g., 37.774900"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
              </div>

              <div>
                <label htmlFor="cmp-lng" className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Longitude
                </label>
                <input
                  id="cmp-lng"
                  type="text"
                  value={longitude}
                  onChange={(e) => setLongitude(e.target.value)}
                  placeholder="e.g., -122.419400"
                  className="w-full px-3.5 py-2.5 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-violet-600"
                />
              </div>
            </div>

            <InteractiveMapPicker
              latitude={latitude}
              longitude={longitude}
              onChangeCoordinates={(lat, lng) => {
                setLatitude(lat);
                setLongitude(lng);
              }}
            />
          </fieldset>

          {error && (
            <div
              role="alert"
              className="rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-xs font-medium text-red-800"
            >
              {error}
            </div>
          )}

          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-slate-500">
              Submitting sets initial status to PENDING and generates a unique tracking ID.
            </p>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 px-6 py-3 text-sm font-semibold text-white bg-gradient-to-r from-blue-700 to-violet-700 hover:from-blue-600 hover:to-violet-600 disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Send className="h-4 w-4" aria-hidden="true" />
              <span>{submitting ? 'Submitting Complaint...' : 'Submit Complaint'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
