import { useEffect, useState, useCallback, useRef } from 'react';
import { Award, Download, AlertCircle, CheckCircle, Clock, Loader2, Upload, FileText, Calendar, X } from 'lucide-react';
import { toast } from 'sonner';
import { certificationsApi, type Certification, type Profile } from '../../lib/api';
import { PageHeader, Card, EmptyState, ErrorBanner, PageSpinner } from './ui/shared';

interface CertificationsProps {
  profile: Profile;
  accessToken: string;
}

// ─── Helpers ──────────────────────────────────────────────────────────────────

type ExpiryInfo = {
  status: 'active' | 'expiring' | 'expired';
  label: string;
  daysLeft: number;
  cardClass: string;
  badgeClass: string;
  iconColor: string;
  Icon: React.ElementType;
};

function getExpiryInfo(expiryDate: string): ExpiryInfo {
  const now     = Date.now();
  const exp     = new Date(expiryDate).getTime();
  const daysLeft = Math.floor((exp - now) / 86_400_000);

  if (daysLeft < 0) {
    return {
      status:    'expired',
      label:     `Expired ${Math.abs(daysLeft)} day${Math.abs(daysLeft) === 1 ? '' : 's'} ago`,
      daysLeft,
      cardClass: 'border-red-200 bg-red-50/40',
      badgeClass:'bg-red-100 text-red-700 border-red-200',
      iconColor: 'text-red-500',
      Icon:      AlertCircle,
    };
  }
  if (daysLeft <= 30) {
    return {
      status:    'expiring',
      label:     `Expires in ${daysLeft} day${daysLeft === 1 ? '' : 's'}`,
      daysLeft,
      cardClass: 'border-yellow-200 bg-yellow-50/40',
      badgeClass:'bg-yellow-100 text-yellow-700 border-yellow-200',
      iconColor: 'text-yellow-500',
      Icon:      Clock,
    };
  }
  return {
    status:    'active',
    label:     `Valid until ${new Date(expiryDate).toLocaleDateString('en-GB')}`,
    daysLeft,
    cardClass: 'border-green-200 bg-green-50/30',
    badgeClass:'bg-green-100 text-green-700 border-green-200',
    iconColor: 'text-green-500',
    Icon:      CheckCircle,
  };
}

/**
 * Downloads a cross-origin file as a blob so the browser saves it
 * instead of opening it in a new tab.
 * Falls back to window.open if the fetch fails (e.g. CORS on the CDN).
 */
async function downloadBlob(url: string, filename: string) {
  try {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Fetch failed');
    const blob = await res.blob();
    const objectUrl = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href     = objectUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    // Revoke after a short delay to allow the download to start
    setTimeout(() => URL.revokeObjectURL(objectUrl), 5000);
  } catch {
    // Fallback: open in new tab — user can save manually
    window.open(url, '_blank', 'noopener,noreferrer');
  }
}

// ─── Upload Certificate Dialog ────────────────────────────────────────────────

type UploadStep = 'upload' | 'details' | 'submitting' | 'success';

interface UploadDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  accessToken: string;
}

function UploadCertificateDialog({ isOpen, onClose, onSuccess, accessToken }: UploadDialogProps) {
  const [step, setStep] = useState<UploadStep>('upload');
  const [file, setFile] = useState<File | null>(null);
  const [uploadedPath, setUploadedPath] = useState<string | null>(null);
  const [certificateName, setCertificateName] = useState('');
  const [issuedDate, setIssuedDate] = useState('');
  const [expiryDate, setExpiryDate] = useState('');
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Reset state when dialog opens/closes
  const handleClose = () => {
    setStep('upload');
    setFile(null);
    setUploadedPath(null);
    setCertificateName('');
    setIssuedDate('');
    setExpiryDate('');
    setError(null);
    onClose();
  };

  // Step 1: Handle file selection and auto-upload
  const handleFileSelect = async (selectedFile: File) => {
    // Validate file type
    if (selectedFile.type !== 'application/pdf') {
      setError('Only PDF files are accepted');
      return;
    }
    
    // Validate file size (10MB limit)
    if (selectedFile.size > 10 * 1024 * 1024) {
      setError('File size must be less than 10MB');
      return;
    }

    setFile(selectedFile);
    setError(null);
    
    // Auto-upload the file
    setStep('submitting');
    try {
      const result = await certificationsApi.upload(selectedFile, accessToken);
      setUploadedPath(result.path);
      setStep('details');
    } catch (err: any) {
      setError(err.message || 'Failed to upload file');
      setStep('upload');
      setFile(null);
    }
  };

  // Step 2: Submit certificate details
  const handleSubmit = async () => {
    // Validate all fields
    if (!certificateName.trim()) {
      setError('Certificate name is required');
      return;
    }
    if (!issuedDate) {
      setError('Issue date is required');
      return;
    }
    if (!expiryDate) {
      setError('Expiry date is required');
      return;
    }
    if (new Date(expiryDate) <= new Date(issuedDate)) {
      setError('Expiry date must be after issue date');
      return;
    }
    if (!uploadedPath) {
      setError('Please upload a certificate file first');
      return;
    }

    setStep('submitting');
    setError(null);

    try {
      await certificationsApi.selfUpload(
        {
          certificate_url: uploadedPath,
          certificate_name: certificateName.trim(),
          issued_date: new Date(issuedDate).toISOString(),
          expiry_date: new Date(expiryDate).toISOString(),
        },
        accessToken,
      );
      
      setStep('success');
      toast.success('Certificate uploaded successfully');
      
      // Auto-close after showing success message
      setTimeout(() => {
        handleClose();
        onSuccess();
      }, 2000);
      
    } catch (err: any) {
      setError(err.message || 'Failed to save certificate');
      setStep('details');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-900">
            {step === 'success' ? 'Certificate Uploaded!' : 'Upload Certificate'}
          </h2>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
            disabled={step === 'submitting'}
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {/* Error banner */}
          {error && (
            <div className="flex items-center gap-2 p-3 mb-4 bg-red-50 border border-red-200 
                          rounded-lg text-red-700 text-sm">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          {/* Success state */}
          {step === 'success' && (
            <div className="text-center py-8">
              <div className="w-16 h-16 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-4">
                <CheckCircle className="w-10 h-10 text-green-500" />
              </div>
              <p className="text-gray-600">Your certificate has been saved successfully.</p>
            </div>
          )}

          {/* Submitting state */}
          {step === 'submitting' && (
            <div className="text-center py-8">
              <Loader2 className="w-16 h-16 text-[#2596be] mx-auto mb-4 animate-spin" />
              <p className="text-gray-600">
                {file && !uploadedPath ? 'Uploading certificate...' : 'Saving your certificate...'}
              </p>
            </div>
          )}

          {/* Upload step */}
          {step === 'upload' && (
            <div className="space-y-4">
              <div
                onClick={() => fileInputRef.current?.click()}
                className="border-2 border-dashed border-gray-300 rounded-xl p-8 text-center 
                         hover:border-[#2596be] hover:bg-blue-50/30 transition-colors cursor-pointer"
              >
                <Upload className="w-10 h-10 text-gray-400 mx-auto mb-3" />
                <p className="text-sm font-medium text-gray-700 mb-1">
                  Click to upload your certificate
                </p>
                <p className="text-xs text-gray-500">PDF files only, up to 10MB</p>
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept=".pdf,application/pdf"
                className="hidden"
                onChange={(e) => {
                  const selectedFile = e.target.files?.[0];
                  if (selectedFile) handleFileSelect(selectedFile);
                  // Reset input so the same file can be re-selected
                  e.target.value = '';
                }}
              />
            </div>
          )}

          {/* Details step */}
          {step === 'details' && (
            <div className="space-y-4">
              {/* File preview */}
              {file && (
                <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-lg">
                  <FileText className="w-5 h-5 text-blue-600 flex-shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-blue-900 truncate">
                      {file.name}
                    </p>
                    <p className="text-xs text-blue-700">
                      {(file.size / 1024 / 1024).toFixed(2)} MB
                    </p>
                  </div>
                  <button
                    onClick={() => {
                      setStep('upload');
                      setFile(null);
                      setUploadedPath(null);
                      setError(null);
                    }}
                    className="text-xs text-blue-600 hover:text-blue-800 underline"
                  >
                    Change
                  </button>
                </div>
              )}

              {/* Certificate Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Certificate Name <span className="text-red-500">*</span>
                </label>
                <input
                  type="text"
                  value={certificateName}
                  onChange={(e) => setCertificateName(e.target.value)}
                  placeholder="e.g., First Aid Training, Fire Safety, OSHA 30"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm 
                           focus:ring-2 focus:ring-[#2596be] focus:border-transparent
                           placeholder:text-gray-400"
                  autoFocus
                />
              </div>

              {/* Issue Date */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Issue Date <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="date"
                    value={issuedDate}
                    onChange={(e) => setIssuedDate(e.target.value)}
                    className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg text-sm 
                             focus:ring-2 focus:ring-[#2596be] focus:border-transparent"
                    max={new Date().toISOString().split('T')[0]}
                  />
                </div>
              </div>

              {/* Expiry Date */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Expiry Date <span className="text-red-500">*</span>
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="date"
                    value={expiryDate}
                    onChange={(e) => setExpiryDate(e.target.value)}
                    className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg text-sm 
                             focus:ring-2 focus:ring-[#2596be] focus:border-transparent"
                    min={issuedDate || new Date().toISOString().split('T')[0]}
                  />
                </div>
                {issuedDate && expiryDate && new Date(expiryDate) <= new Date(issuedDate) && (
                  <p className="text-xs text-red-600 mt-1">
                    Expiry date must be after the issue date
                  </p>
                )}
              </div>

              {/* Actions */}
              <div className="flex gap-3 pt-2">
                <button
                  onClick={() => {
                    setStep('upload');
                    setFile(null);
                    setUploadedPath(null);
                    setError(null);
                  }}
                  className="flex-1 px-4 py-2.5 border border-gray-300 rounded-lg text-sm font-medium 
                           text-gray-700 hover:bg-gray-50 transition-colors"
                >
                  Back
                </button>
                <button
                  onClick={handleSubmit}
                  disabled={!certificateName.trim() || !issuedDate || !expiryDate}
                  className="flex-1 px-4 py-2.5 bg-[#2596be] text-white rounded-lg text-sm 
                           font-semibold hover:bg-[#1f7a9c] disabled:opacity-50 
                           disabled:cursor-not-allowed transition-colors"
                >
                  Save Certificate
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

// ─── Cert Card ────────────────────────────────────────────────────────────────

function CertCard({ cert, token }: { cert: Certification; token: string }) {
  const [downloading, setDownloading] = useState(false);
  const info = getExpiryInfo(cert.expiry_date);
  const Icon = info.Icon;

  // Use certificate name if available, otherwise fall back to course title
  const displayName = cert.name || cert.courses?.title || 'Unknown certificate';

  const handleDownload = async () => {
    if (!cert.certificate_url) {
      toast.error('No certificate file available.');
      return;
    }
    setDownloading(true);
    try {
      const { signed_url } = await certificationsApi.getUrl(cert.id, token);
      const filename = `${displayName.replace(/[^a-zA-Z0-9]/g, '_')}.pdf`;
      await downloadBlob(signed_url, filename);
      toast.success('Certificate downloaded');
    } catch (err: any) {
      toast.error(err.message ?? 'Download failed');
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Card className={`border-2 ${info.cardClass} overflow-hidden`}>
      {/* Status accent bar */}
      <div className={`h-1 ${
        info.status === 'active'   ? 'bg-green-400'  :
        info.status === 'expiring' ? 'bg-yellow-400' : 'bg-red-400'
      }`} />

      <div className="p-5">
        {/* Header */}
        <div className="flex items-start justify-between mb-4">
          <div className={`w-11 h-11 rounded-xl flex items-center justify-center ${
            info.status === 'active'   ? 'bg-green-100'  :
            info.status === 'expiring' ? 'bg-yellow-100' : 'bg-red-100'
          }`}>
            <Award className={`w-5 h-5 ${info.iconColor}`} />
          </div>

          <button
            onClick={handleDownload}
            disabled={downloading || !cert.certificate_url}
            title={cert.certificate_url ? 'Download PDF' : 'No file available'}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[#2596be] text-white text-xs
                       font-semibold rounded-lg hover:bg-[#1f7a9c] disabled:opacity-50 transition-colors"
          >
            {downloading
              ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
              : <Download className="w-3.5 h-3.5" />}
            {downloading ? 'Downloading…' : 'Download'}
          </button>
        </div>

        {/* Certificate name / Course title */}
        <h3 className="text-sm font-bold text-gray-900 mb-3 leading-snug">
          {displayName}
        </h3>

        {/* Dates */}
        <div className="space-y-1 text-xs text-gray-500 mb-3">
          <p>
            <span className="font-medium text-gray-600">Issued: </span>
            {new Date(cert.issued_date).toLocaleDateString('en-GB')}
          </p>
          <p>
            <span className="font-medium text-gray-600">Expires: </span>
            {new Date(cert.expiry_date).toLocaleDateString('en-GB')}
          </p>
        </div>

        {/* Status badge */}
        <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full
                          text-[11px] font-semibold border ${info.badgeClass}`}>
          <Icon className="w-3 h-3" />
          {info.label}
        </span>
      </div>
    </Card>
  );
}

// ─── Summary badge ────────────────────────────────────────────────────────────

function SummaryBadge({ count, label, color }: { count: number; label: string; color: string }) {
  return (
    <div className={`flex items-center gap-2 px-4 py-3 rounded-xl border ${color}`}>
      <span className="text-2xl font-bold">{count}</span>
      <span className="text-xs font-medium opacity-80">{label}</span>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export function Certifications({ profile, accessToken }: CertificationsProps) {
  const [certifications, setCertifications] = useState<Certification[]>([]);
  const [loading, setLoading]               = useState(true);
  const [error, setError]                   = useState<string | null>(null);
  const [filter, setFilter]                 = useState<'all' | 'active' | 'expiring' | 'expired'>('all');
  const [showUploadDialog, setShowUploadDialog] = useState(false);

  

  const fetchCertifications = useCallback(async () => {
    setError(null);
    try {
      // No trainee_id param — backend always scopes to the requesting user for trainees
      const data = await certificationsApi.list(accessToken);
      setCertifications(data);
    } catch (err: any) {
      setError(err.message ?? 'Failed to load certifications');
    } finally {
      setLoading(false);
    }
  }, [accessToken]);

  useEffect(() => { fetchCertifications(); }, [fetchCertifications]);

  const withStatus = certifications.map((c) => ({
    cert: c,
    info: getExpiryInfo(c.expiry_date),
  }));

  const counts = {
    active:   withStatus.filter((c) => c.info.status === 'active').length,
    expiring: withStatus.filter((c) => c.info.status === 'expiring').length,
    expired:  withStatus.filter((c) => c.info.status === 'expired').length,
  };

  const filtered =
    filter === 'all'
      ? withStatus
      : withStatus.filter((c) => c.info.status === filter);

  if (loading) return <PageSpinner />;

  return (
    <div className="p-6 max-w-5xl space-y-6">
      <PageHeader
        title="My Certifications"
        subtitle="View and download your earned training certificates"
        action={
          <button
            onClick={() => setShowUploadDialog(true)}
            className="flex items-center gap-2 px-4 py-2.5 bg-[#2596be] text-white 
                     rounded-xl text-sm font-semibold hover:bg-[#1f7a9c] transition-colors"
          >
            <Upload className="w-4 h-4" />
            Upload Certificate
          </button>
        }
      />

      {error && <ErrorBanner message={error} onRetry={fetchCertifications} />}

      {/* Summary strip */}
      {certifications.length > 0 && (
        <div className="flex gap-3 flex-wrap">
          <SummaryBadge count={counts.active}   label="Active"        color="bg-green-50  border-green-200  text-green-700"  />
          <SummaryBadge count={counts.expiring} label="Expiring soon" color="bg-yellow-50 border-yellow-200 text-yellow-700" />
          <SummaryBadge count={counts.expired}  label="Expired"       color="bg-red-50    border-red-200    text-red-700"    />
        </div>
      )}

      {/* Filter tabs */}
      {certifications.length > 0 && (
        <div className="flex gap-1.5 flex-wrap">
          {(['all', 'active', 'expiring', 'expired'] as const).map((key) => {
            const count = key === 'all' ? certifications.length : counts[key];
            return (
              <button
                key={key}
                onClick={() => setFilter(key)}
                className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors ${
                  filter === key
                    ? 'bg-[#2596be] text-white'
                    : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
                }`}
              >
                {key === 'expiring' ? 'Expiring soon' : key}
                <span className={`ml-1.5 px-1.5 py-0.5 rounded-full text-[10px] font-bold ${
                  filter === key ? 'bg-white/20' : 'bg-gray-100'
                }`}>
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Grid */}
      {filtered.length === 0 ? (
        <EmptyState
          icon={Award}
          message={
            certifications.length === 0
              ? 'No certifications yet. Complete enrolled courses to earn certificates, or upload your own.'
              : `No ${filter === 'expiring' ? 'expiring soon' : filter} certificates.`
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {filtered.map(({ cert }) => (
            <CertCard key={cert.id} cert={cert} token={accessToken} />
          ))}
        </div>
      )}

      {/* Upload Dialog */}
      <UploadCertificateDialog
        isOpen={showUploadDialog}
        onClose={() => setShowUploadDialog(false)}
        onSuccess={fetchCertifications}
        accessToken={accessToken}
      />
    </div>
  );
}