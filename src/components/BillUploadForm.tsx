/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from "react";
import { Facility, Activity, ActivityCategory, EMISSION_FACTORS } from "../types";
import { FileUp, Sparkles, Loader2, AlertCircle, CheckCircle, HelpCircle, Edit } from "lucide-react";
import { DEMO_BILL_EXTRACTION } from "../demoResponses";
import { getAuthenticatedApiHeaders } from "../lib/api";

interface BillUploadFormProps {
  facilities: Facility[];
  onAddActivity: (activity: Omit<Activity, "id" | "emissions">) => void;
  isDemoMode?: boolean;
}

export default function BillUploadForm({ facilities, onAddActivity, isDemoMode }: BillUploadFormProps) {
  const [dragActive, setDragActive] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadingStep, setLoadingStep] = useState("");
  const [error, setError] = useState("");
  
  // Extracted preview variables
  const [extractedData, setExtractedData] = useState<{
    billingPeriod: string | null;
    consumptionKWh: number | null;
    totalCostEur: number | null;
    fuelType: 'electricity' | 'natural_gas' | null;
    extractedSuccessfully: boolean;
    explanation: string;
    warnings: string[];
    reviewRequired: boolean;
  } | null>(null);

  // Review fields
  const [facilityId, setFacilityId] = useState(facilities[0]?.id || "");
  const [reviewDate, setReviewDate] = useState(new Date().toISOString().split("T")[0]);
  const [reviewPeriod, setReviewPeriod] = useState("");
  const [reviewConsumption, setReviewConsumption] = useState<number>(Number.NaN);
  const [reviewCost, setReviewCost] = useState<number>(Number.NaN);
  const [reviewFuelType, setReviewFuelType] = useState<'electricity' | 'natural_gas' | "">("");

  const [committed, setCommitted] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDrag = (e: React.DragEvent) => {
    e.stopPropagation();
    if (e.type === "dragenter" || e.type === "dragover") {
      setDragActive(true);
    } else if (e.type === "dragleave") {
      setDragActive(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.stopPropagation();
    setDragActive(false);
    setError("");
    setExtractedData(null);
    setCommitted(false);

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      processFile(e.dataTransfer.files[0]);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setError("");
    setExtractedData(null);
    setCommitted(false);
    if (e.target.files && e.target.files[0]) {
      processFile(e.target.files[0]);
    }
  };

  const processFile = (selectedFile: File) => {
    // We accept general PNG/JPEG/JPG images and PDFs. Let's verify size < 10mb
    const allowedTypes = ["image/png", "image/jpeg", "image/jpg", "application/pdf"];
    if (!allowedTypes.includes(selectedFile.type)) {
      setError("Supported file types are PNG, JPEG/JPG, and PDF invoices.");
      return;
    }

    if (selectedFile.size > 10 * 1024 * 1024) {
      setError("File size exceeds 10MB limit. Compress your scans.");
      return;
    }

    setFile(selectedFile);
    uploadAndExtract(selectedFile);
  };

  const uploadAndExtract = (selectedFile: File) => {
    setLoading(true);
    setLoadingStep("Reading local file bytes into memory...");

    if (isDemoMode) {
      setTimeout(() => {
        setLoadingStep("Processing EDP utility bill layout with pre-configured parser...");
        setTimeout(() => {
          setLoading(false);
          setExtractedData(DEMO_BILL_EXTRACTION as any);
          setReviewPeriod(DEMO_BILL_EXTRACTION.billingPeriod);
          setReviewConsumption(DEMO_BILL_EXTRACTION.consumptionKWh);
          setReviewCost(DEMO_BILL_EXTRACTION.totalCostEur);
          setReviewFuelType(DEMO_BILL_EXTRACTION.fuelType as any);
        }, 400);
      }, 300);
      return;
    }

    const reader = new FileReader();
    reader.onload = async () => {
      try {
        setLoadingStep("Encrypting payload and transmitting to Gemini Engine...");
        const base64Data = (reader.result as string).split(",")[1];

        const payload = {
          fileData: base64Data,
          fileName: selectedFile.name,
          mimeType: selectedFile.type
        };

        setLoadingStep("Multimodal Gemini model analyzing layout of EDP/Iberdrola bill...");
        const response = await fetch("/api/upload-bill", {
          method: "POST",
          headers: await getAuthenticatedApiHeaders(),
          body: JSON.stringify(payload),
        });

        const result = await response.json();
        setLoading(false);

        if (response.ok) {
          setExtractedData(result);
          // Pre-fill review inputs
          setReviewPeriod(result.billingPeriod ?? "");
          setReviewConsumption(result.consumptionKWh ?? Number.NaN);
          setReviewCost(result.totalCostEur ?? Number.NaN);
          setReviewFuelType(result.fuelType ?? "");
        } else {
          setError(result.error || "Gemini could not identify consumption on this receipt. Verify quality and try again.");
        }
      } catch (err: any) {
        setLoading(false);
        setError(err instanceof Error ? err.message : "Network error contacting document extraction server.");
      }
    };

    reader.onerror = () => {
      setLoading(false);
      setError("Failed to read the local file bytes.");
    };

    reader.readAsDataURL(selectedFile);
  };

  const handleCommitReview = () => {
    if (!facilityId) {
      setError("Please select a controlled facility boundary before committing.");
      return;
    }
    if (!reviewPeriod.trim()) {
      setError("Billing period is missing. Enter or correct it before committing.");
      return;
    }
    const parsedReviewDate = new Date(`${reviewDate}T00:00:00.000Z`);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(reviewDate) || Number.isNaN(parsedReviewDate.getTime()) || parsedReviewDate.toISOString().slice(0, 10) !== reviewDate) {
      setError("Enter a valid filing date before committing.");
      return;
    }
    if (!reviewFuelType) {
      setError("Select the fuel type before committing.");
      return;
    }
    if (!Number.isFinite(reviewConsumption) || reviewConsumption < 0) {
      setError("Consumption is missing or invalid. Enter a finite, non-negative value.");
      return;
    }
    if (!Number.isFinite(reviewCost) || reviewCost < 0) {
      setError("Total cost is missing or invalid. Enter a finite, non-negative value.");
      return;
    }

    const category: ActivityCategory = reviewFuelType === "electricity" ? "scope2_electricity" : "scope1_stationary";

    onAddActivity({
      date: reviewDate,
      facilityId,
      category,
      subType: reviewFuelType,
      value: Number(reviewConsumption),
      unit: "kWh",
      cost: Number(reviewCost),
      isExtracted: true,
      description: `AI Extracted EDP/Invoice - Billing Period: "${reviewPeriod}"`
    });

    setCommitted(true);
    setExtractedData(null);
    setFile(null);
  };

  const onButtonClick = () => {
    fileInputRef.current?.click();
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <div className="flex items-center gap-2 mb-4">
          <div className="bg-violet-50 text-violet-700 p-2 rounded-lg">
            <Sparkles className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-800">Direct Invoice Scanning (OCR)</h3>
            <p className="text-xs text-slate-400">Scan EDP, Endesa or Galp electricity / gas bills to populate entries using Gemini AI.</p>
          </div>
        </div>

        {committed && (
          <div className="mb-6 p-4 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-sm flex items-center gap-2">
            <CheckCircle className="h-5 w-5 flex-shrink-0" />
            <span>AI extracted activity confirmed, verified, and successfully committed to the corporate ledger!</span>
          </div>
        )}

        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-800 text-sm flex items-center gap-2">
            <AlertCircle className="h-5 w-5 flex-shrink-0" />
            <span className="font-medium">{error}</span>
          </div>
        )}

        {/* Drag and Drop Zone */}
        {!loading && !extractedData && (
          <div
            onDragEnter={handleDrag}
            onDragOver={handleDrag}
            onDragLeave={handleDrag}
            onDrop={handleDrop}
            className={`cursor-pointer group flex flex-col items-center justify-center border-2 border-dashed rounded-2xl p-10 h-64 text-center transition-all ${
              dragActive ? "border-teal-500 bg-teal-50/50" : "border-slate-200 bg-slate-50 hover:bg-slate-100/50"
            }`}
            onClick={onButtonClick}
          >
            <input
              ref={fileInputRef}
              type="file"
              className="hidden"
              accept=".png,.jpg,.jpeg,.pdf"
              onChange={handleFileChange}
            />
            <div className="bg-white group-hover:scale-105 transition-transform p-3 rounded-xl shadow-xs border border-slate-200 text-slate-400 mb-4">
              <FileUp className="h-6 w-6 text-violet-600" />
            </div>
            <p className="text-sm font-semibold text-slate-700">
              Drag & drop utility invoice scan, or <span className="text-violet-600 underline">browse files</span>
            </p>
            <p className="text-xs text-slate-400 mt-1.5 font-sans leading-wider">
              Supports PDF, PNG, JPG files (Max 10MB)
            </p>
          </div>
        )}

        {/* Uploading Skeleton */}
        {loading && (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 p-12 bg-slate-55 text-center h-64">
            <Loader2 className="h-10 w-10 text-violet-600 animate-spin mb-4" />
            <p className="text-sm font-semibold text-slate-800">Processing Corporate Bill</p>
            <p className="text-xs text-slate-400 mt-1 animate-pulse italic">{loadingStep}</p>
          </div>
        )}
      </div>

      {/* Verification and prefill Review Area (Never Auto-saved!) */}
      {extractedData && (
        <div className="bg-teal-50/30 border border-teal-200/80 rounded-2xl p-6 shadow-xs space-y-6 animate-fade-in-up">
          <div className="flex items-center justify-between border-b border-teal-200/50 pb-3">
            <div className="flex items-center gap-2">
              <Edit className="h-5 w-5 text-teal-700" />
              <div>
                <h4 className="text-sm font-bold text-slate-900">Step 2: Review and File Verification</h4>
                <p className="text-xs text-slate-500">Examine Gemini extracted parameters before releasing into official ledger.</p>
              </div>
            </div>
            <span className="text-xs font-mono bg-teal-100/80 text-teal-800 font-bold py-0.5 px-2 rounded">
              PENDING DIRECT SIGN-OFF
            </span>
          </div>

          <div className="p-3 bg-white border border-slate-200 rounded-xl">
            <p className="text-xs font-semibold text-slate-700">Source document</p>
            <p className="text-sm text-slate-900">{file?.name || "Uploaded utility bill"}</p>
            <p className="text-xs text-slate-500">
              {file?.type || "Unknown file type"}{file ? ` · ${(file.size / (1024 * 1024)).toFixed(2)} MB` : ""}
            </p>
            <p className="mt-1 text-xs text-slate-500">The AI values below are retained separately from your corrections.</p>
          </div>

          <div className="p-4 bg-white border border-teal-200/60 rounded-xl space-y-2">
            <div className="flex items-start text-xs text-slate-600 gap-1.5">
              <HelpCircle className="h-4 w-4 text-violet-600 flex-shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold text-slate-800">Extracted metadata feedback:</span>
                {" "}{extractedData.explanation}
                {extractedData.reviewRequired && (
                  <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-amber-900">
                    <p className="font-semibold">Manual verification required. Missing or uncertain fields are left blank and must be completed before posting.</p>
                    <ul className="mt-1 list-disc pl-4">
                      {(extractedData.warnings || []).map((warning, index) => <li key={index}>{warning}</li>)}
                    </ul>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                Linked Company Boundary Asset
              </label>
              <select
                value={facilityId}
                onChange={(e) => setFacilityId(e.target.value)}
                className="w-full bg-white px-3 py-2 border border-slate-200 focus:ring-2 focus:ring-teal-500 rounded-xl text-slate-900 text-sm focus:outline-hidden"
                required
              >
                {facilities.map((fac) => (
                  <option key={fac.id} value={fac.id}>
                    {fac.name} ({fac.type})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                Filing Date (Filing context)
              </label>
              <input
                type="date"
                value={reviewDate}
                onChange={(e) => setReviewDate(e.target.value)}
                className="w-full bg-white px-3 py-2 border border-slate-200 focus:ring-2 focus:ring-teal-500 rounded-xl text-slate-900 text-sm focus:outline-hidden"
                required
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                Billing Cycle / Period
              </label>
              <input
                type="text"
                value={reviewPeriod}
                onChange={(e) => setReviewPeriod(e.target.value)}
                className="w-full bg-white px-3 py-2 border border-slate-200 focus:ring-2 focus:ring-teal-500 rounded-xl text-slate-900 text-sm focus:outline-hidden"
                placeholder="e.g. 01/12/2025 - 31/12/2025"
                required
              />
              <p className="mt-1 text-xs text-slate-500">AI extracted: {extractedData.billingPeriod ?? "Not extracted / ambiguous"}</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                Filing fuel / resource sub-type
              </label>
              <select
                value={reviewFuelType}
                onChange={(e) => setReviewFuelType(e.target.value as 'electricity' | 'natural_gas' | "")}
                className="w-full bg-white px-3 py-2 border border-slate-200 focus:ring-2 focus:ring-teal-500 rounded-xl text-slate-900 text-sm focus:outline-hidden"
                required
              >
                <option value="">Select fuel type...</option>
                <option value="electricity">Direct Grid Electricity (Scope 2)</option>
                <option value="natural_gas">Natural Gas Pipeline (Scope 1)</option>
              </select>
              <p className="mt-1 text-xs text-slate-500">AI extracted: {extractedData.fuelType ?? "Not extracted / ambiguous"}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                Consumption Value (kWh)
              </label>
              <input
                type="number"
                value={Number.isFinite(reviewConsumption) ? reviewConsumption : ""}
                onChange={(e) => setReviewConsumption(e.target.value === "" ? Number.NaN : Number(e.target.value))}
                min="0"
                step="any"
                className="w-full bg-white px-3 py-2 border border-slate-200 focus:ring-2 focus:ring-teal-500 rounded-xl text-slate-900 text-sm focus:outline-hidden"
                required
              />
              <p className="mt-1 text-xs text-slate-500">AI extracted: {extractedData.consumptionKWh ?? "Not extracted / ambiguous"} kWh</p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 uppercase mb-1">
                Total Extracted Cost (EUR €)
              </label>
              <input
                type="number"
                value={Number.isFinite(reviewCost) ? reviewCost : ""}
                onChange={(e) => setReviewCost(e.target.value === "" ? Number.NaN : Number(e.target.value))}
                min="0"
                step="any"
                className="w-full bg-white px-3 py-2 border border-slate-200 focus:ring-2 focus:ring-teal-500 rounded-xl text-slate-900 text-sm focus:outline-hidden"
                required
              />
              <p className="mt-1 text-xs text-slate-500">AI extracted: {extractedData.totalCostEur ?? "Not extracted / ambiguous"} EUR</p>
            </div>
          </div>

          {/* Recalculation panel */}
          <div className="p-4 bg-teal-50/50 rounded-xl border border-teal-200 flex items-center justify-between">
            <div className="text-xs text-slate-600">
              <span className="font-semibold block text-slate-700">Ledger accounting preview:</span>
              Category: {reviewFuelType === "electricity" ? "Scope 2 electricity" : reviewFuelType === "natural_gas" ? "Scope 1 stationary" : "Select fuel type"} {reviewFuelType ? `@ ${EMISSION_FACTORS[reviewFuelType].factor} kg CO2e/kWh` : ""}
            </div>
            <div className="text-right">
              <p className="text-[11px] text-slate-500 uppercase font-semibold">Commit emissions output:</p>
              <p className="text-base font-black text-teal-800 font-mono">
                {Number.isFinite(reviewConsumption) && reviewFuelType
                  ? (reviewConsumption * EMISSION_FACTORS[reviewFuelType].factor).toLocaleString(undefined, { maximumFractionDigits: 1 }) + " kg CO2e"
                  : "Complete required fields"}
              </p>
            </div>
          </div>

          <div className="flex gap-4">
            <button
              type="button"
              onClick={() => {
                setExtractedData(null);
                setFile(null);
              }}
              className="flex-1 text-center py-2.5 px-4 rounded-xl text-xs font-semibold border border-slate-300 hover:bg-slate-100 text-slate-700 cursor-pointer transition-colors"
            >
              Cancel and Discard Scans
            </button>
            <button
              type="button"
              onClick={handleCommitReview}
              className="flex-1 text-center py-2.5 px-4 rounded-xl text-xs font-bold bg-teal-600 hover:bg-teal-700 text-white shadow-xs cursor-pointer transition-all"
            >
              Verify, Approve & Commit
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
