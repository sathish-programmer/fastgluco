import React, { useState, useEffect } from 'react';
import ReactQuill from 'react-quill';
import 'react-quill/dist/quill.snow.css';
import {
  Save
} from 'lucide-react';
import type { AdminProfile } from '../context/AdminAuthContext';


export interface LegalDocumentsViewProps {
  apiUrl: string;
  token: string | null;
  admin: AdminProfile | null;
  variant: 'legal' | 'app-user-terms';
}

export const LegalDocumentsView: React.FC<LegalDocumentsViewProps> = ({ apiUrl, token, admin, variant }) => {
  // Legal Docs state
  const [privacyPolicy, setPrivacyPolicy] = useState('');
  const [termsOfService, setTermsOfService] = useState('');
  const [legalSaving, setLegalSaving] = useState(false);
  const fetchLegalDocuments = async () => {
    try {
      const [priv, term] = await Promise.all([
        fetch(`${apiUrl}/legal/PrivacyPolicy`, { cache: 'no-store' }).then(r => r.json()).catch(() => ({ content: '' })),
        fetch(`${apiUrl}/legal/TermsOfService`, { cache: 'no-store' }).then(r => r.json()).catch(() => ({ content: '' }))
      ]);
      if (priv.content) setPrivacyPolicy(priv.content);
      if (term.content) setTermsOfService(term.content);
    } catch (e) {
      console.error(e);
    }
  };
  const handleSaveLegal = async (type: string, content: string) => {
    try {
      setLegalSaving(true);
      const res = await fetch(`${apiUrl}/admin/legal/${type}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${token}` },
        body: JSON.stringify({ documentType: type, content })
      });
      if (res.ok) {
        alert('Legal Document saved successfully.');
      } else {
        alert('Error saving document.');
      }
    } catch (e) {
      console.error(e);
    } finally {
      setLegalSaving(false);
    }
  };
  // Fetch on entering this view (mirrors the shell's per-view fetch effect)
  useEffect(() => {
    if (token && admin && admin.role !== 'Doctor' && admin.role !== 'Vendor' && admin.role !== 'LabPartner') {
      fetchLegalDocuments();
    }
  }, [token, admin]);

  if (variant === 'legal') {
    return (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-slate-800">Legal Documents</h2>
                <p className="text-xs text-slate-400 font-semibold mt-0.5">Manage Privacy Policy and Terms of Service content (Markdown supported).</p>
              </div>

              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-soft space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-sm font-bold text-slate-800">Privacy Policy</h3>
                  <button
                    onClick={() => handleSaveLegal('PrivacyPolicy', privacyPolicy)}
                    disabled={legalSaving}
                    className="bg-primary hover:bg-primary-dark text-white font-bold py-2 px-4 rounded-xl text-xs flex items-center space-x-1.5 shadow-soft transition-all"
                  >
                    <Save className="h-4 w-4" />
                    <span>{legalSaving ? 'Saving...' : 'Save Privacy Policy'}</span>
                  </button>
                </div>
                <div className="bg-white [&_.ql-container]:rounded-b-2xl [&_.ql-toolbar]:rounded-t-2xl [&_.ql-editor]:min-h-[200px]">
                  <ReactQuill
                    theme="snow"
                    value={privacyPolicy}
                    onChange={setPrivacyPolicy}
                    placeholder="Enter Privacy Policy content..."
                  />
                </div>
              </div>

              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-soft space-y-4">
                <div className="flex justify-between items-center">
                  <h3 className="text-sm font-bold text-slate-800">Terms of Service</h3>
                  <button
                    onClick={() => handleSaveLegal('TermsOfService', termsOfService)}
                    disabled={legalSaving}
                    className="bg-primary hover:bg-primary-dark text-white font-bold py-2 px-4 rounded-xl text-xs flex items-center space-x-1.5 shadow-soft transition-all"
                  >
                    <Save className="h-4 w-4" />
                    <span>{legalSaving ? 'Saving...' : 'Save Terms'}</span>
                  </button>
                </div>
                <div className="bg-white [&_.ql-container]:rounded-b-2xl [&_.ql-toolbar]:rounded-t-2xl [&_.ql-editor]:min-h-[200px]">
                  <ReactQuill
                    theme="snow"
                    value={termsOfService}
                    onChange={setTermsOfService}
                    placeholder="Enter Terms of Service content..."
                  />
                </div>
              </div>
            </div>
    );
  }
  return (
            <div className="space-y-6">
              <div>
                <h2 className="text-xl font-bold text-slate-800">App User Terms & Conditions</h2>
                <p className="text-xs text-slate-400 font-semibold mt-0.5">Manage the Master Disclaimer, Privacy Notice & Terms of Use presented to application users during mandatory onboarding.</p>
              </div>

              <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-soft space-y-4">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="text-sm font-bold text-slate-800">Master Disclaimer, Privacy Notice & Terms Content</h3>
                    <p className="text-xs text-slate-500 mt-0.5">Changes saved here will immediately reflect on the user mobile and web Terms Acceptance page.</p>
                  </div>
                  <button
                    onClick={() => handleSaveLegal('TermsOfService', termsOfService)}
                    disabled={legalSaving}
                    className="bg-primary hover:bg-primary-dark text-white font-bold py-2 px-4 rounded-xl text-xs flex items-center space-x-1.5 shadow-soft transition-all"
                  >
                    <Save className="h-4 w-4" />
                    <span>{legalSaving ? 'Saving...' : 'Save App User Terms'}</span>
                  </button>
                </div>
                <div className="bg-white [&_.ql-container]:rounded-b-2xl [&_.ql-toolbar]:rounded-t-2xl [&_.ql-editor]:min-h-[350px]">
                  <ReactQuill
                    theme="snow"
                    value={termsOfService}
                    onChange={setTermsOfService}
                    placeholder="Enter complete Master Disclaimer, Privacy Notice & Terms of Use..."
                  />
                </div>
              </div>
            </div>
  );
};
