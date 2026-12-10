/**
 * @license
 * SPDX-License-Identifier: Apache-2.5
 */

import React, { useState, useRef } from "react";
import { Facility, Activity, ActivityCategory, EMISSION_FACTORS } from "../types";
import { parseCsvRecords } from "../lib/csv";
import { Upload, FileSpreadsheet, CheckCircle, AlertCircle, RefreshCw, Layers } from "lucide-react";

interface CSVImporterProps {
  facilities: Facility[];
  onImportActivities: (newActivities: Activity[]) => void;
}

interface ParsedRow {
  date: string;
  facilityName: string;
  facilityId: string;
  category: ActivityCategory;
  subType: Activity['subType'];
  value: number;
  unit: 'kWh' | 'litres';
  cost?: number;
  description: string;
  isValid: boolean;
  error?: string;
  calcEmissions: number;
}

export default function CSVImporter({ facilities, onImportActivities }: CSVImporterProps) {
  const [csvText, setCsvText] = useState("");
  const [parsedRows, setParsedRows] = useState<ParsedRow[]>([]);
  const [success, setSuccess] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    setErrorMsg("");
    setSuccess(false);

    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.name.endsWith(".csv")) {
      setErrorMsg("Please upload a valid comma-separated (.csv) spreadsheet file.");
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target?.result as string;
      setCsvText(text);
      parseCSV(text);
    };
    reader.readAsText(file);
  };

  const parseCSV = (text: string) => {
    try {
      if (!text.trim()) {
        setErrorMsg("The uploaded CSV spreadsheet file appears to be completely empty.");
        return;
      }

      const records = parseCsvRecords(text);
      if (records.length < 2) {
        setErrorMsg("CSV must contain at least a header row and one transactional activity line.");
        return;
      }

      // Read header keys
      // Expected headers: date, facility, category, value, unit, subtype, cost, description
      const headers = records[0].map(h => h.trim().toLowerCase());
      
      const dateIdx = headers.indexOf("date");
      const facilityIdx = headers.indexOf("facility");
      const categoryIdx = headers.indexOf("category");
      const valueIdx = headers.indexOf("value");
      const unitIdx = headers.indexOf("unit");
      const subtypeIdx = headers.indexOf("subtype");
      const costIdx = headers.indexOf("cost");
      const descIdx = headers.indexOf("description");

      if (dateIdx === -1 || facilityIdx === -1 || categoryIdx === -1 || valueIdx === -1) {
        setErrorMsg("Missing critical headers. Your CSV columns must include: 'date', 'facility', 'category', and 'value'.");
        return;
      }

      const rowsToImport: ParsedRow[] = [];
      const seenRows = new Set<string>();

      for (let i = 1; i < records.length; i++) {
        const columns = records[i].map(col => col.trim());
        if (columns.every(col => col === "")) continue; // Skip blank records
        
        const rawDate = columns[dateIdx] || "";
        const rawFacility = columns[facilityIdx] || "";
        const rawCategory = columns[categoryIdx] || "";
        const rawValueText = columns[valueIdx] || "";
        const rawValue = rawValueText === "" ? Number.NaN : Number(rawValueText);
        const rawUnit = (columns[unitIdx] || "").toLowerCase();
        const rawSubtype = (columns[subtypeIdx] || "").toLowerCase();
        const rawCostText = costIdx !== -1 ? (columns[costIdx] || "") : "";
        const rawCost = rawCostText === "" ? undefined : Number(rawCostText);
        const rawDesc = descIdx !== -1 ? columns[descIdx] || "" : "CSV Ingestion Load";

        let isValid = true;
        let error = "";

        // Validate date
        const parsedDate = new Date(`${rawDate}T00:00:00.000Z`);
        if (!/^\d{4}-\d{2}-\d{2}$/.test(rawDate) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== rawDate) {
          isValid = false;
          error = "Date must be a real calendar date in YYYY-MM-DD format.";
        }

        // Match facility
        let matchedFacility = facilities.find(
          f => f.name.toLowerCase() === rawFacility.toLowerCase() || f.id.toLowerCase() === rawFacility.toLowerCase()
        );

        if (!matchedFacility) {
          // Fallback: match by facility id or register a placeholder
          isValid = false;
          error = `Operational facility "${rawFacility}" is not registered in corporate boundaries.`;
        }

        // Validate Category and resolve subtype
        let category: ActivityCategory = "scope2_electricity";
        let subType: Activity['subType'] = "electricity";

        const normCat = rawCategory.toLowerCase();
        const normSubtype = rawSubtype.replace(/[\\s-]+/g, "_");
        if (normCat.includes("electricity") || normCat.includes("scope2")) {
          category = "scope2_electricity";
          subType = "electricity";
          if (normSubtype && normSubtype !== "electricity") {
            isValid = false;
            error = "Scope 2 electricity rows must use the electricity subtype.";
          }
        } else if (normCat.includes("stationary") || normCat.includes("gas") || normCat.includes("heating")) {
          category = "scope1_stationary";
          if (!normSubtype || normSubtype === "diesel") {
            subType = "diesel";
          } else if (normSubtype === "gas" || normSubtype === "natural_gas") {
            subType = "natural_gas";
          } else {
            isValid = false;
            error = "Stationary combustion subtype must be diesel or natural_gas.";
          }
        } else if (normCat.includes("mobile") || normCat.includes("fleet") || normCat.includes("car")) {
          category = "scope1_mobile";
          if (!normSubtype || normSubtype === "diesel") {
            subType = "diesel";
          } else if (normSubtype === "petrol" || normSubtype === "gasolina") {
            subType = "petrol";
          } else {
            isValid = false;
            error = "Mobile combustion subtype must be diesel or petrol.";
          }
        } else {
          isValid = false;
          error = `Category must be 'scope1_stationary', 'scope1_mobile', or 'scope2_electricity'.`;
        }

        // Validate numeric values and subtype/unit compatibility before calculating.
        const expectedUnit = EMISSION_FACTORS[subType].unit;
        if (!Number.isFinite(rawValue) || rawValue < 0) {
          isValid = false;
          error = "Measurement value must be a finite, non-negative number.";
        }
        if (rawUnit && !["kwh", "litres", "liters", "litros"].includes(rawUnit)) {
          isValid = false;
          error = "Unit must be kWh or litres.";
        }
        if (rawUnit && ((expectedUnit === "kWh" && rawUnit !== "kwh") || (expectedUnit === "litres" && !["litres", "liters", "litros"].includes(rawUnit)))) {
          isValid = false;
          error = `Unit does not match the selected subtype (${expectedUnit}).`;
        }
        if (rawCost !== undefined && (!Number.isFinite(rawCost) || rawCost < 0)) {
          isValid = false;
          error = "Cost must be a finite, non-negative number when provided.";
        }

        const duplicateKey = [rawDate, matchedFacility?.id || rawFacility.toLowerCase(), category, subType, rawValue, expectedUnit].join("|");
        if (seenRows.has(duplicateKey)) {
          isValid = false;
          error = "Duplicate activity row detected.";
        } else {
          seenRows.add(duplicateKey);
        }

        let calcEmissions = 0;
        if (isValid) {
          calcEmissions = rawValue * EMISSION_FACTORS[subType].factor;
        }

        rowsToImport.push({
          date: rawDate,
          facilityName: rawFacility,
          facilityId: matchedFacility?.id || "unassigned",
          category,
          subType,
          value: Number.isFinite(rawValue) ? rawValue : 0,
          unit: expectedUnit,
          cost: rawCost,
          description: rawDesc || `CSV line ${i}`,
          isValid,
          error,
          calcEmissions
        });
      }

      setParsedRows(rowsToImport);
    } catch (err) {
      setErrorMsg("Failed to parse this spreadsheet structure. Confirm formatting and try again.");
    }
  };

  const handleCommitImport = () => {
    const validRows = parsedRows.filter(r => r.isValid);
    if (validRows.length === 0) {
      setErrorMsg("No valid rows were found to import. Correct validation labels first.");
      return;
    }

    const compiledActivities: Activity[] = validRows.map((r, i) => ({
      id: `csv-${Date.now()}-${i}`,
      date: r.date,
      facilityId: r.facilityId,
      category: r.category,
      subType: r.subType,
      value: r.value,
      unit: r.unit,
      emissions: r.calcEmissions,
      cost: r.cost !== undefined && !isNaN(r.cost) ? r.cost : (null as any),
      description: r.description || ""
    }));

    onImportActivities(compiledActivities);
    setSuccess(true);
    setParsedRows([]);
    setCsvText("");
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6 animate-fade-in">
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <div className="flex items-center gap-2 mb-4">
          <div className="bg-emerald-50 text-emerald-700 p-2 rounded-lg">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-slate-800">CSV Bulk Activity Import</h3>
            <p className="text-xs text-slate-400">Import structured historical data directly to bypass manual logging lines.</p>
          </div>
        </div>

        {success && (
          <div className="mb-6 p-4 rounded-xl bg-teal-50 border border-teal-200 text-teal-800 text-sm flex items-center gap-2">
            <CheckCircle className="h-5 w-5 flex-shrink-0" />
            <span className="font-semibold">All valid CSV rows successfully merged into active carbon ledger!</span>
          </div>
        )}

        {errorMsg && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-red-850 text-sm flex items-center gap-2">
            <AlertCircle className="h-5 w-5 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* CSV Guidlines */}
        <div className="p-4 rounded-xl border border-slate-200 bg-slate-50 text-xs space-y-3 mb-6">
          <p className="font-bold text-slate-700 flex items-center gap-1">
            <Layers className="h-3.5 w-3.5 text-emerald-600" /> Expected CSV Column Headers Structure:
          </p>
          <code className="block bg-slate-100 p-2 rounded text-indigo-700 select-all font-mono">
            date, facility, category, value, unit, subtype, cost, description
          </code>
          <p className="text-[11px] text-slate-500 leading-normal">
            • <span className="font-semibold">date</span>: "YYYY-MM-DD" style e.g., <code className="bg-white py-0.5 px-1 rounded font-mono">2026-01-18</code>.<br />
            • <span className="font-semibold">facility</span>: Facility name e.g., <code className="bg-white py-0.5 px-1 rounded font-mono">Aveiro Production Plant</code>.<br />
            • <span className="font-semibold">category</span>: <code className="bg-white py-0.5 px-1 rounded font-mono">scope2_electricity</code>, <code className="bg-white py-0.5 px-1 rounded font-mono">scope1_stationary</code>, or <code className="bg-white py-0.5 px-1 rounded font-mono">scope1_mobile</code>.<br />
            • <span className="font-semibold">unit & subtype</span>: <code className="bg-white py-0.5 px-1 rounded font-mono">kWh</code> (electricity, gas) or <code className="bg-white py-0.5 px-1 rounded font-mono">litres</code> (diesel, petrol).
          </p>
        </div>

        {/* Trigger files upload */}
        <div className="flex gap-4">
          <input
            ref={fileInputRef}
            type="file"
            className="hidden"
            accept=".csv"
            onChange={handleFileUpload}
          />
          <button
            onClick={() => fileInputRef.current?.click()}
            className="flex-1 inline-flex items-center justify-center gap-2 py-3 px-4 bg-emerald-600 hover:bg-emerald-750 text-white rounded-xl text-xs font-bold transition-all shadow-xs cursor-pointer"
          >
            <Upload className="h-4 w-4" />
            Upload CSV Activity Log
          </button>
        </div>
      </div>

      {/* Review CSV items */}
      {parsedRows.length > 0 && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-xs animate-fade-in-up">
          <div className="px-5 py-4 bg-slate-50 border-b border-slate-200 flex items-center justify-between">
            <div>
              <h4 className="text-sm font-bold text-slate-900">Spreadsheet Row Verification</h4>
              <p className="text-[11px] text-slate-400">Total lines discovered: {parsedRows.length} ({parsedRows.filter(r => r.isValid).length} compliant, {parsedRows.filter(r => !r.isValid).length} warnings)</p>
            </div>
            <button
              onClick={() => {
                setParsedRows([]);
                setCsvText("");
              }}
              className="p-1 px-2 hover:bg-slate-200 rounded-lg text-xs font-bold text-slate-500 cursor-pointer inline-flex items-center gap-1"
            >
              <RefreshCw className="h-3 w-3" /> Realize fresh file
            </button>
          </div>

          <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 text-xs">
            {parsedRows.map((row, idx) => (
              <div key={idx} className={`p-4 flex items-center justify-between gap-3 ${row.isValid ? "hover:bg-slate-50/50" : "bg-red-50/40"}`}>
                <div className="min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-mono bg-slate-100 px-1 py-0.5 rounded text-[10px] font-semibold text-slate-650">{row.date}</span>
                    <span className="font-semibold text-slate-800">{row.facilityName}</span>
                    <span className="text-slate-400">({row.category})</span>
                  </div>
                  {row.isValid ? (
                    <p className="text-[11px] text-slate-500 mt-1 uppercase tracking-wider font-mono bg-emerald-50 text-emerald-800 inline-block px-1 rounded">
                      Emissions equivalent: {row.calcEmissions.toFixed(1)} kg CO2e
                    </p>
                  ) : (
                    <p className="text-[11px] text-red-650 font-semibold mt-1 flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" /> Error: {row.error}
                    </p>
                  )}
                </div>
                <div className="text-right font-mono font-bold text-slate-600 whitespace-nowrap">
                  {row.value} {row.unit}
                </div>
              </div>
            ))}
          </div>

          <div className="p-4 bg-slate-50 border-t border-slate-200 flex gap-4">
            <button
              onClick={handleCommitImport}
              disabled={parsedRows.filter(r => r.isValid).length === 0}
              className="flex-1 py-2.5 px-4 rounded-xl text-xs font-bold bg-emerald-600 hover:bg-emerald-700 text-white cursor-pointer transition-all disabled:opacity-40"
            >
              Ingest Selected Records ({parsedRows.filter(r => r.isValid).length} files)
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
