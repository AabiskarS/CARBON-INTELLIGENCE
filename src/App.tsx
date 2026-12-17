/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { useState, useEffect } from "react";
import { onAuthStateChanged, User as FirebaseUser } from "firebase/auth";
import {
  doc,
  collection,
  onSnapshot,
  setDoc,
  deleteDoc,
  writeBatch
} from "firebase/firestore";
import { Company, Activity, EMISSION_FACTORS } from "./types";
import { calculateEmissions } from "./lib/emissions";
import { auth, db, signOut, handleFirestoreError, OperationType, googleProvider, signInWithPopup } from "./lib/firebase";
import { DEMO_COMPANY, DEMO_ACTIVITIES } from "./demoResponses";

// Components
import LoginForm from "./components/LoginForm";
import ProfileForm from "./components/ProfileForm";
import AddActivityForm from "./components/AddActivityForm";
import BillUploadForm from "./components/BillUploadForm";
import CarbonCharts from "./components/CarbonCharts";
import AICarbonCoach from "./components/AICarbonCoach";
import AIInsightsReport from "./components/AIInsightsReport";
import ReportExporter from "./components/ReportExporter";
import CSVImporter from "./components/CSVImporter";

// Icons
import {
  Building2,
  CalendarDays,
  FileSpreadsheet,
  Globe,
  LogOut,
  Sparkles,
  User,
  LayoutDashboard,
  PlusSquare,
  Compass,
  MessageSquare,
  Fingerprint,
  Layers,
  Loader2,
  Database
} from "lucide-react";

export default function App() {
  const [currentUser, setCurrentUser] = useState<FirebaseUser | null>(null);
  const [isDemoMode, setIsDemoMode] = useState(false);
  const [authLoading, setAuthLoading] = useState(true);
  const [company, setCompany] = useState<Company | null>(null);
  const [activities, setActivities] = useState<Activity[]>([]);
  const [firestoreSyncing, setFirestoreSyncing] = useState(false);

  const [activeTab, setActiveTab] = useState<
    "dashboard" | "add_activity" | "insights" | "coach" | "profile" | "exporter"
  >("dashboard");

  const [logType, setLogType] = useState<"manual" | "scan" | "bulk_csv">("manual");

  const handleStartDemo = () => {
    setIsDemoMode(true);
    setCompany(DEMO_COMPANY);
    setActivities(DEMO_ACTIVITIES);
    setActiveTab("dashboard");
  };

  const handleExitDemo = () => {
    setIsDemoMode(false);
    setCompany(null);
    setActivities([]);
    setActiveTab("dashboard");
  };

  const handleGoogleSignInFromDemo = async () => {
    try {
      await signInWithPopup(auth, googleProvider);
      setIsDemoMode(false);
    } catch (err: any) {
      console.error("Google Sign-In error:", err);
    }
  };

  // Track Firebase Auth state
  useEffect(() => {
    const unsubscribeAuth = onAuthStateChanged(auth, (user) => {
      setCurrentUser(user);
      if (user) {
        setIsDemoMode(false);
      } else {
        if (!isDemoMode) {
          setCompany(null);
          setActivities([]);
        }
      }
      setAuthLoading(false);
    });

    return () => unsubscribeAuth();
  }, []);

  // Listen to Firestore real-time updates for company and activities
  useEffect(() => {
    if (!currentUser) {
      if (!isDemoMode) {
        setCompany(null);
        setActivities([]);
      }
      return;
    }

    // Reset memory before listening to Firestore
    if (!isDemoMode) {
      setActivities([]);
    }

    const userId = currentUser.uid;
    const companyDocRef = doc(db, "users", userId);
    const activitiesColRef = collection(db, "users", userId, "activities");

    // Real-time listener for user's company profile
    const unsubCompany = onSnapshot(
      companyDocRef,
      async (docSnap) => {
        const defaultOrgName = currentUser.displayName
          ? `${currentUser.displayName}'s Organization`
          : currentUser.email
          ? `${currentUser.email.split("@")[0]}'s Organization`
          : "My Organization";

        if (docSnap.exists()) {
          const data = docSnap.data();

          // Check if document contains old prototype placeholder company names
          const isOldSampleName =
            data.name === "Santos & Filhos, Lda." ||
            data.name === "Serralharia Central de Aveiro, Lda." ||
            data.name === "Padaria Central" ||
            data.name === "Padaria Central, Lda." ||
            data.name === "Demo Enterprises, Lda.";

          const finalName = (!data.name || isOldSampleName) ? defaultOrgName : data.name;

          if (isOldSampleName) {
            // Overwrite old prototype sample company names with user's actual organization
            setDoc(companyDocRef, { name: defaultOrgName }, { merge: true }).catch(() => {});
          }

          setCompany({
            name: finalName,
            industrySector: data.industrySector || "General Business",
            employeeCount: data.employeeCount ?? 10,
            reportingYear: data.reportingYear ?? new Date().getFullYear(),
            facilities: data.facilities && data.facilities.length > 0
              ? data.facilities
              : [{ id: "fac-1", name: "Main Facility", type: "office" }]
          });
        } else {
          // Initialize fresh company profile in Firestore for new user
          const initialCompany: Company = {
            name: defaultOrgName,
            industrySector: "General Business",
            employeeCount: 10,
            reportingYear: new Date().getFullYear(),
            facilities: [
              { id: "fac-1", name: "Main Facility", type: "office" }
            ]
          };

          try {
            await setDoc(companyDocRef, {
              ...initialCompany,
              userId,
              updatedAt: new Date().toISOString()
            });
          } catch (err) {
            handleFirestoreError(err, OperationType.CREATE, `users/${userId}`);
          }
        }
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${userId}`);
      }
    );

    // Old prototype sample activity IDs to filter out and prune from real accounts
    const sampleIds = new Set([
      "act-1", "act-2", "act-3", "act-4", "act-5", "act-6", "act-7", "act-8",
      "demo-act-1", "demo-act-2", "demo-act-3", "demo-act-4", "demo-act-5"
    ]);

    // Real-time listener for user's carbon activities
    const unsubActivities = onSnapshot(
      activitiesColRef,
      (snapshot) => {
        const items: Activity[] = [];
        snapshot.forEach((docSnap) => {
          const act = docSnap.data() as Activity;
          // If this document is an old sample prototype item accidentally saved in the user's collection, delete it
          if (sampleIds.has(docSnap.id) || (act.id && sampleIds.has(act.id))) {
            deleteDoc(docSnap.ref).catch(() => {});
            return;
          }
          items.push(act);
        });
        // Sort newest first
        items.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
        setActivities(items);
      },
      (error) => {
        handleFirestoreError(error, OperationType.GET, `users/${userId}/activities`);
      }
    );

    return () => {
      unsubCompany();
      unsubActivities();
    };
  }, [currentUser]);

  const handleLogout = async () => {
    if (isDemoMode) {
      handleExitDemo();
      return;
    }
    try {
      await signOut(auth);
      setCurrentUser(null);
      setCompany(null);
      setActivities([]);
      setActiveTab("dashboard");
    } catch (err) {
      console.error("Sign-out error:", err);
    }
  };

  // Corporate Profile updates persisted to Firestore (or in-memory in Demo Mode)
  const handleUpdateCompany = async (updatedCompany: Company) => {
    if (isDemoMode) {
      setCompany(updatedCompany);
      return;
    }
    if (!currentUser) return;
    setFirestoreSyncing(true);
    const userId = currentUser.uid;
    try {
      const sanitizedCompany: Record<string, any> = {
        name: updatedCompany.name || "My Organization",
        industrySector: updatedCompany.industrySector || "General Business",
        employeeCount: Number(updatedCompany.employeeCount) || 1,
        reportingYear: Number(updatedCompany.reportingYear) || new Date().getFullYear(),
        facilities: updatedCompany.facilities || [],
        userId,
        updatedAt: new Date().toISOString()
      };
      Object.keys(sanitizedCompany).forEach((k) => {
        if (sanitizedCompany[k] === undefined) delete sanitizedCompany[k];
      });

      await setDoc(doc(db, "users", userId), sanitizedCompany, { merge: true });
    } catch (err) {
      handleFirestoreError(err, OperationType.UPDATE, `users/${userId}`);
    } finally {
      setFirestoreSyncing(false);
    }
  };

  // Add individual activity to Firestore (or in-memory in Demo Mode)
  const handleAddActivity = async (newAct: Omit<Activity, "id" | "emissions">) => {
    const factorEntry = EMISSION_FACTORS[newAct.subType];
    const emissionsEquivalent = calculateEmissions(newAct.value, newAct.subType);
    const activityId = `act-${Date.now()}`;
    const calculatedAt = new Date().toISOString();

    // Guarantee no undefined fields can ever be passed to Firestore.
    // The factor is retained as provenance; its unresolved status is intentional.
    const sanitizedActivity: Record<string, any> = {
      id: activityId,
      date: newAct.date || new Date().toISOString().split("T")[0],
      facilityId: newAct.facilityId || "fac-1",
      category: newAct.category,
      subType: newAct.subType,
      value: Number(newAct.value) || 0,
      unit: newAct.unit || "kWh",
      emissions: emissionsEquivalent,
      emissionsProvenance: {
        resultType: "application_calculated",
        outputUnit: "kg CO2e",
        formulaVersion: "legacy-linear-v1",
        factorValue: factorEntry.factor,
        factorUnit: `kg CO2e/${factorEntry.unit}`,
        factorDescription: factorEntry.description,
        factorStatus: "unresolved",
        accountingMethod: newAct.subType === "electricity" ? "unresolved" : "unresolved",
        calculatedAt
      },
      cost: newAct.cost !== undefined && newAct.cost !== null && !isNaN(Number(newAct.cost)) ? Number(newAct.cost) : null,
      description: newAct.description !== undefined && newAct.description !== null ? String(newAct.description) : "",
      isExtracted: newAct.isExtracted === true,
      userId: currentUser ? currentUser.uid : "demo-user",
      createdAt: calculatedAt
    };

    Object.keys(sanitizedActivity).forEach((key) => {
      if (sanitizedActivity[key] === undefined) {
        delete sanitizedActivity[key];
      }
    });

    const fullActivity = sanitizedActivity as Activity;

    if (isDemoMode) {
      setActivities((prev) => [fullActivity, ...prev]);
      return;
    }

    if (!currentUser) return;
    setFirestoreSyncing(true);
    const userId = currentUser.uid;

    try {
      const actRef = doc(db, "users", userId, "activities", activityId);
      await setDoc(actRef, fullActivity);
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, `users/${userId}/activities/${activityId}`);
    } finally {
      setFirestoreSyncing(false);
    }
  };

  // Direct append bulk activities (from csv load) into Firestore (or in-memory in Demo Mode)
  const handleImportActivities = async (newActivities: Activity[]) => {
    const sanitizedList: Activity[] = newActivities.map((act) => {
      const actId = act.id || `act-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`;
      const cleanItem: Record<string, any> = {
        id: actId,
        date: act.date || new Date().toISOString().split("T")[0],
        facilityId: act.facilityId || "fac-1",
        category: act.category,
        subType: act.subType,
        value: Number(act.value) || 0,
        unit: act.unit || "kWh",
        emissions: Number(act.emissions) || 0,
        cost: act.cost !== undefined && act.cost !== null && !isNaN(Number(act.cost)) ? Number(act.cost) : null,
        description: act.description !== undefined && act.description !== null ? String(act.description) : "",
        userId: currentUser ? currentUser.uid : "demo-user",
        createdAt: new Date().toISOString()
      };
      Object.keys(cleanItem).forEach((k) => {
        if (cleanItem[k] === undefined) delete cleanItem[k];
      });
      return cleanItem as Activity;
    });

    if (isDemoMode) {
      setActivities((prev) => [...sanitizedList, ...prev]);
      return;
    }

    if (!currentUser) return;
    setFirestoreSyncing(true);
    const userId = currentUser.uid;

    try {
      const batch = writeBatch(db);
      sanitizedList.forEach((act) => {
        const actRef = doc(db, "users", userId, "activities", act.id);
        batch.set(actRef, act);
      });
      await batch.commit();
    } catch (err) {
      handleFirestoreError(err, OperationType.WRITE, `users/${userId}/activities`);
    } finally {
      setFirestoreSyncing(false);
    }
  };
