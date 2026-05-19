// UploadCertificateDialog.tsx
import { useState, useRef } from 'react';
import { X, Upload, FileText, Calendar, Loader2, AlertCircle, CheckCircle } from 'lucide-react';
import { toast } from 'sonner';
import { certificationsApi } from '../../lib/api';

interface UploadCertificateDialogProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  accessToken: string;
}

type Step = 'upload' | 'details' | 'submitting' | 'success';

export function UploadCertificateDialog({ 
  isOpen, 
  onClose, 
  onSuccess, 
  accessToken 
}: UploadCertificateDialogProps) {
  const [step, setStep] = useState<Step>('upload');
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

  // Step 1: Upload PDF
  const handleFileSelect = async (selectedFile: File) => {
    // Validate
    if (selectedFile.type !== 'application/pdf') {
      setError('Only PDF files are accepted');
      return;
    }
    if (selectedFile.size > 10 * 1024 * 1024) { // 10MB
      setError('File size must be less than 10MB');
      return;
    }

    setFile(selectedFile);
    setError(null);
    setStep('details');
    
    // Auto-upload the file
    try {
      const result = await certificationsApi.upload(selectedFile, accessToken);
      setUploadedPath(result.path);
    } catch (err: any) {
      setError(err.message || 'Failed to upload file');
      setStep('upload');
    }
  };

const handleSubmit = async () => {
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
    setStep('upload');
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
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-md mx-4 overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between p-6 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-900">
            {step === 'success' ? 'Certificate Uploaded!' : 'Upload Certificate'}
          </h2>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
          >
            <X className="w-5 h-5 text-gray-500" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6">
          {error && (
            <div className="flex items-center gap-2 p-3 mb-4 bg-red-50 border border-red-200 
                          rounded-lg text-red-700 text-sm">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              {error}
            </div>
          )}

          {step === 'success' ? (
            <div className="text-center py-8">
              <CheckCircle className="w-16 h-16 text-green-500 mx-auto mb-4" />
              <p className="text-gray-600">Your certificate has been saved successfully.</p>
            </div>
          ) : step === 'submitting' ? (
            <div className="text-center py-8">
              <Loader2 className="w-16 h-16 text-[#2596be] mx-auto mb-4 animate-spin" />
              <p className="text-gray-600">Saving your certificate...</p>
            </div>
          ) : step === 'upload' ? (
            /* File Upload Zone */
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
                accept=".pdf"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) handleFileSelect(file);
                }}
              />
            </div>
          ) : (
            /* Certificate Details Form */
            <div className="space-y-4">
              {/* File preview */}
              <div className="flex items-center gap-3 p-3 bg-blue-50 rounded-lg">
                <FileText className="w-5 h-5 text-blue-600 flex-shrink-0" />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-blue-900 truncate">
                    {file?.name}
                  </p>
                  <p className="text-xs text-blue-700">
                    {(file!.size / 1024 / 1024).toFixed(2)} MB
                  </p>
                </div>
              </div>

              {/* Certificate Name */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Certificate Name
                </label>
                <input
                  type="text"
                  value={certificateName}
                  onChange={(e) => setCertificateName(e.target.value)}
                  placeholder="e.g., First Aid Training, Fire Safety"
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm 
                           focus:ring-2 focus:ring-[#2596be] focus:border-transparent"
                />
              </div>

              {/* Issue Date */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Issue Date
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
                  <input
                    type="date"
                    value={issuedDate}
                    onChange={(e) => setIssuedDate(e.target.value)}
                    className="w-full pl-10 pr-3 py-2 border border-gray-300 rounded-lg text-sm 
                             focus:ring-2 focus:ring-[#2596be] focus:border-transparent"
                    max={new Date().toISOString().split('T')[0]} // Can't be in future
                  />
                </div>
              </div>

              {/* Expiry Date */}
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1.5">
                  Expiry Date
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
                  disabled={!certificateName || !issuedDate || !expiryDate}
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