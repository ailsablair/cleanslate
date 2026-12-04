/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */
import React, { useState, useEffect } from 'react';
import { Sidebar, NavTab } from './components/Sidebar';
import { Header } from './components/Header';
import { DashboardView } from './components/DashboardView';
import { MonthlyReportView } from './components/MonthlyReportView';
import { UserProfileView } from './components/UserProfileView';
import { BankAccountsView } from './components/BankAccountsView';
import { ReceiptsView } from './components/ReceiptsView';
import { CategorizeView } from './components/CategorizeView';
import { SupportView } from './components/SupportView';
import { LitBotView } from './components/LitBotView';
import { EmailDispatchModal } from './components/EmailDispatchModal';
import { SpendingTrendsView } from './components/SpendingTrendsView';
import { DischargePathwayView } from './components/DischargePathwayView';
import { SurplusSimulatorView } from './components/SurplusSimulatorView';
import { ComplianceModal } from './components/ComplianceModal';
import { AuthModal } from './components/AuthModal';

import { 
  UserProfile, 
  MonthlyReport, 
  BankAccount, 
  Transaction, 
  Receipt, 
  LIT, 
  EmailDispatch,
  FinancialGoal
} from './types';

import { 
  INITIAL_USER_PROFILE, 
  INITIAL_BANK_ACCOUNTS, 
  INITIAL_TRANSACTIONS, 
  INITIAL_MONTHLY_REPORTS, 
  INITIAL_RECEIPTS 
} from './lib/mockData';

import { 
  INITIAL_FINANCIAL_GOALS, 
  fetchGoalsFromDb, 
  saveGoalToDb, 
  deleteGoalFromDb 
} from './lib/spendingTrendsData';

import { fetchLITs, INITIAL_LITS } from './lib/litDatabase';
import { 
  sendProfileUpdateEmail, 
  sendMonthlyReportEmail, 
  fetchRecentEmailDispatches 
} from './lib/emailService';

import { subscribeToAuthChanges, logoutUser } from './lib/authService';
import { db } from './lib/firebase';
import { doc, getDoc, setDoc, getDocFromServer } from 'firebase/firestore';
import { MailIcon } from './components/ui/CleanSlateIcons';
import { applyTransactionsToMonthlyReport } from './lib/form65ReportUpdater';
import {
  createShortCleanSlateTxId,
  normalizeTransactionId,
} from './lib/transactionUtils';

export default function App() {
  const [currentTab, setCurrentTab] = useState<NavTab>(() => {
    if (typeof window !== 'undefined' && window.location.search.includes('oauth_state_id=')) {
      return 'bank-accounts';
    }
    return 'dashboard';
  });
  
  // Auth & Compliance Modals
  const [isComplianceOpen, setIsComplianceOpen] = useState<boolean>(false);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState<boolean>(false);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(true);
  const [isNewTxModalOpen, setIsNewTxModalOpen] = useState<boolean>(false);
  const [isUploadReceiptModalOpen, setIsUploadReceiptModalOpen] = useState<boolean>(false);
  const [isConfirmQueueOpen, setIsConfirmQueueOpen] = useState<boolean>(false);
  const [confirmQueueStartTxId, setConfirmQueueStartTxId] = useState<string | null>(null);
  const [pendingReportByTxId, setPendingReportByTxId] = useState<Record<string, string>>({});
  
  // Core application states
  const [profile, setProfile] = useState<UserProfile>(() => {
    const saved = localStorage.getItem('cleanslate_profile');
    return saved ? JSON.parse(saved) : INITIAL_USER_PROFILE;
  });

  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>(() => {
    const saved = localStorage.getItem('cleanslate_banks');
    return saved ? JSON.parse(saved) : INITIAL_BANK_ACCOUNTS;
  });

  const [transactions, setTransactions] = useState<Transaction[]>(() => {
    const saved = localStorage.getItem('cleanslate_txs');
    const parsed: Transaction[] = saved ? JSON.parse(saved) : INITIAL_TRANSACTIONS;
    return parsed.map((tx) => ({
      ...tx,
      id: normalizeTransactionId(tx.id),
    }));
  });

  const [monthlyReports, setMonthlyReports] = useState<MonthlyReport[]>(() => {
    const saved = localStorage.getItem('cleanslate_reports');
    return saved ? JSON.parse(saved) : INITIAL_MONTHLY_REPORTS;
  });

  const [receipts, setReceipts] = useState<Receipt[]>(() => {
    const saved = localStorage.getItem('cleanslate_receipts');
    return saved ? JSON.parse(saved) : INITIAL_RECEIPTS;
  });

  const [goals, setGoals] = useState<FinancialGoal[]>(() => {
    const saved = localStorage.getItem('cleanslate_goals');
    return saved ? JSON.parse(saved) : INITIAL_FINANCIAL_GOALS;
  });

  const [lits, setLits] = useState<LIT[]>(INITIAL_LITS);
  const [currentReportId, setCurrentReportId] = useState<string>('rep-sep-2022');
  const [isSyncingBanks, setIsSyncingBanks] = useState<boolean>(false);

  // Email Dispatches State & Toast
  const [emailDispatches, setEmailDispatches] = useState<EmailDispatch[]>([]);
  const [isEmailModalOpen, setIsEmailModalOpen] = useState<boolean>(false);
  const [activeDispatchForModal, setActiveDispatchForModal] = useState<EmailDispatch | null>(null);
  const [latestDispatchToast, setLatestDispatchToast] = useState<EmailDispatch | null>(null);

  // Initialize and load database on mount + Subscribe to Firebase Auth
  useEffect(() => {
    // Auth state listener
    const unsubscribeAuth = subscribeToAuthChanges((authState) => {
      setIsAuthenticated(authState.isAuthenticated);
      if (authState.profile) {
        setProfile(authState.profile);
      }
    });

    async function loadData() {
      try {
        // Test connection to Firestore
        await getDocFromServer(doc(db, 'test', 'connection')).catch(() => {
          // Normal if 'test/connection' doc does not exist yet
        });

        // Load LIT database
        const loadedLits = await fetchLITs();
        if (loadedLits && loadedLits.length > 0) {
          setLits(loadedLits);
        }

        // Load recent email dispatches
        const dispatches = await fetchRecentEmailDispatches();
        if (dispatches && dispatches.length > 0) {
          setEmailDispatches(dispatches);
        }

        // Load discharge goals
        const loadedGoals = await fetchGoalsFromDb(profile.uid);
        if (loadedGoals && loadedGoals.length > 0) {
          setGoals(loadedGoals);
        }

        // Check for user profile in Firestore
        const userDoc = await getDoc(doc(db, 'users', profile.uid));
        if (userDoc.exists()) {
          setProfile(userDoc.data() as UserProfile);
        }
      } catch (err) {
        console.warn('Firestore initial boot note:', err);
      }

      try {
        // Check if server has connected Plaid items (e.g. Sandbox dummy account) not yet hydrated locally
        const cachedRes = await fetch(
          `/api/bank/plaid/cached?userId=${encodeURIComponent(profile.uid)}`
        ).catch(() => null);
        if (
          cachedRes &&
          cachedRes.ok &&
          cachedRes.headers.get('content-type')?.includes('application/json')
        ) {
          const cached = await cachedRes.json();
          if (Array.isArray(cached.accounts) && cached.accounts.length > 0) {
            setBankAccounts(prev => {
              const existingIds = new Set(prev.map(a => a.id));
              const newAccs = (cached.accounts as BankAccount[]).filter(a => !existingIds.has(a.id));
              return newAccs.length > 0 ? [...prev, ...newAccs] : prev;
            });
          }
          if (Array.isArray(cached.transactions) && cached.transactions.length > 0) {
            mergeSyncedTransactions(cached.transactions);
          }
        }
      } catch {
        // Ignore offline/static hosting check
      }
    }
    loadData();

    return () => unsubscribeAuth();
  }, []);

  // Log Out Handler
  const handleLogout = async () => {
    try {
      await logoutUser(false);
      setIsAuthenticated(false);
      setIsAuthModalOpen(true);
    } catch (err) {
      console.warn('Logout note:', err);
    }
  };

  // Local Cache Purge Handler for PIPEDA
  const handlePurgeLocalData = () => {
    localStorage.clear();
    setProfile(INITIAL_USER_PROFILE);
    setBankAccounts(INITIAL_BANK_ACCOUNTS);
    setTransactions(INITIAL_TRANSACTIONS);
    setMonthlyReports(INITIAL_MONTHLY_REPORTS);
    setReceipts(INITIAL_RECEIPTS);
    setGoals(INITIAL_FINANCIAL_GOALS);
  };

  // Save changes locally to guarantee instant persistence
  useEffect(() => {
    localStorage.setItem('cleanslate_profile', JSON.stringify(profile));
  }, [profile]);

  useEffect(() => {
    localStorage.setItem('cleanslate_banks', JSON.stringify(bankAccounts));
  }, [bankAccounts]);

  useEffect(() => {
    localStorage.setItem('cleanslate_txs', JSON.stringify(transactions));
  }, [transactions]);

  useEffect(() => {
    localStorage.setItem('cleanslate_reports', JSON.stringify(monthlyReports));
  }, [monthlyReports]);

  useEffect(() => {
    localStorage.setItem('cleanslate_receipts', JSON.stringify(receipts));
  }, [receipts]);

  useEffect(() => {
    localStorage.setItem('cleanslate_goals', JSON.stringify(goals));
  }, [goals]);

  // Goal handlers
  const handleAddGoal = async (newGoal: FinancialGoal) => {
    setGoals(prev => [newGoal, ...prev]);
    await saveGoalToDb(newGoal);
  };

  const handleUpdateGoal = async (updatedGoal: FinancialGoal) => {
    setGoals(prev => prev.map(g => g.id === updatedGoal.id ? updatedGoal : g));
    await saveGoalToDb(updatedGoal);
  };

  const handleDeleteGoal = async (goalId: string) => {
    setGoals(prev => prev.filter(g => g.id !== goalId));
    await deleteGoalFromDb(goalId);
  };

  // Handler: Save User Profile + Automatic Email to LIT
  const handleSaveProfile = async (updatedProfile: UserProfile) => {
    setProfile(updatedProfile);
    
    // Save to Firestore
    try {
      await setDoc(doc(db, 'users', updatedProfile.uid), updatedProfile);
    } catch (e) {
      console.warn('Firestore user save failed silently:', e);
    }

    // Automatically email the LIT directly
    const dispatch = await sendProfileUpdateEmail(updatedProfile);
    setEmailDispatches(prev => [dispatch, ...prev]);
    setLatestDispatchToast(dispatch);
    setTimeout(() => setLatestDispatchToast(null), 6000);
  };

  // Handler: Submit Monthly Report + Automatic Email to LIT
  const handleSubmitMonthlyReport = async (reportToSubmit: MonthlyReport) => {
    const updated = {
      ...reportToSubmit,
      status: 'Submitted' as const,
      submittedAt: new Date().toISOString(),
      sentToLitEmail: profile.litEmail,
      sentToLitName: profile.litName,
      lastEditDate: `Submitted on ${new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric' })}`
    };

    setMonthlyReports(prev => prev.map(r => r.id === updated.id ? updated : r));

    // Save to Firestore
    try {
      await setDoc(doc(db, 'monthlyReports', updated.id), updated);
    } catch (e) {
      console.warn('Firestore report save note:', e);
    }

    // Automatically email the LIT directly
    const dispatch = await sendMonthlyReportEmail(profile, updated);
    setEmailDispatches(prev => [dispatch, ...prev]);
    setLatestDispatchToast(dispatch);
    setTimeout(() => setLatestDispatchToast(null), 6000);
  };

  const handleUpdateReport = (updated: MonthlyReport) => {
    setMonthlyReports(prev => prev.map(r => r.id === updated.id ? updated : r));
  };

  // Bank Account API Integration Handlers
  const handleAddBankAccount = (newAccount: Omit<BankAccount, 'id'>) => {
    const created: BankAccount = {
      ...newAccount,
      id: `bank-${Date.now()}`
    };
    setBankAccounts(prev => [...prev, created]);
  };

  const handleUpdateBankAccount = (updated: BankAccount) => {
    setBankAccounts(prev => prev.map(a => a.id === updated.id ? updated : a));
  };

  const handleDeleteBankAccount = async (id: string) => {
    const target = bankAccounts.find(a => a.id === id);
    const nextAccounts = bankAccounts.filter(a => a.id !== id);
    setBankAccounts(nextAccounts);

    if (target?.plaidItemId && !nextAccounts.some(a => a.plaidItemId === target.plaidItemId)) {
      fetch(`/api/bank/plaid/item/${encodeURIComponent(target.plaidItemId)}`, {
        method: 'DELETE'
      }).catch(() => {});
    }
  };

  const mergeSyncedTransactions = (incoming: Transaction[], removedIds: string[] = []) => {
    if (incoming.length === 0 && removedIds.length === 0) return;
    const removedSet = new Set(removedIds.map((id) => normalizeTransactionId(id)));
    setTransactions(prev => {
      const kept = prev.filter(t => !removedSet.has(t.id));
      const existingById = new Map(kept.map(t => [t.id, t]));
      const existingSignatures = new Set(
        kept.map(t => `${t.date}|${t.company.toLowerCase()}|${t.amount.toFixed(2)}`)
      );

      const newItems: Transaction[] = [];
      for (const rawTx of incoming) {
        const tx: Transaction = {
          ...rawTx,
          id: normalizeTransactionId(rawTx.id),
        };
        if (existingById.has(tx.id)) {
          existingById.set(tx.id, { ...existingById.get(tx.id)!, ...tx });
          continue;
        }
        const sig = `${tx.date}|${tx.company.toLowerCase()}|${tx.amount.toFixed(2)}`;
        if (!existingSignatures.has(sig)) {
          existingSignatures.add(sig);
          newItems.push(tx);
        }
      }

      return [...newItems, ...Array.from(existingById.values())];
    });
  };

  const triggerConfirmQueueForBatch = (batch: Transaction[]) => {
    const firstUncertain = batch.find(t => !t.isCategorized || t.needsConfirmation);
    if (firstUncertain) {
      setConfirmQueueStartTxId(firstUncertain.id);
      setCurrentTab('categorize');
      setIsConfirmQueueOpen(true);
    }
  };

  const handlePlaidConnected = (newAccounts: BankAccount[], syncedTransactions: Transaction[]) => {
    if (newAccounts.length > 0) {
      setBankAccounts(prev => {
        const map = new Map(prev.map(a => [a.id, a]));
        for (const acc of newAccounts) {
          map.set(acc.id, acc);
        }
        return Array.from(map.values());
      });
    }
    mergeSyncedTransactions(syncedTransactions);
    triggerConfirmQueueForBatch(syncedTransactions);
  };

  const handleStatementImported = ({
    account,
    isUpdate,
    transactions: importedTxs
  }: {
    account: BankAccount | Omit<BankAccount, 'id'>;
    isUpdate: boolean;
    transactions: Array<Omit<Transaction, 'id'>>;
  }) => {
    let targetAccountId = '';
    if (isUpdate && 'id' in account) {
      targetAccountId = account.id;
      setBankAccounts(prev => prev.map(a => (a.id === account.id ? account : a)));
    } else {
      targetAccountId = `bank-${Date.now()}`;
      const created: BankAccount = {
        ...account,
        id: targetAccountId
      };
      setBankAccounts(prev => [...prev, created]);
    }

    const withIds: Transaction[] = importedTxs.map((tx, idx) => ({
      ...tx,
      accountId: tx.accountId || targetAccountId,
      id: createShortCleanSlateTxId(`stmt-${Date.now()}-${idx}-${tx.company}-${tx.amount}`)
    }));
    mergeSyncedTransactions(withIds);
    triggerConfirmQueueForBatch(withIds);
  };

  const handleImportReportStatementTransactions = (
    reportId: string,
    importedTxs: Array<Omit<Transaction, 'id'>>
  ) => {
    const withIds: Transaction[] = importedTxs.map((tx, idx) => ({
      ...tx,
      id: createShortCleanSlateTxId(`rep-${Date.now()}-${idx}-${tx.company}-${tx.amount}`)
    }));
    mergeSyncedTransactions(withIds);

    const uncertainItems = withIds.filter(t => !t.isCategorized || t.needsConfirmation);
    if (uncertainItems.length > 0) {
      setPendingReportByTxId(prev => {
        const next = { ...prev };
        uncertainItems.forEach(item => {
          next[item.id] = reportId;
        });
        return next;
      });
      setConfirmQueueStartTxId(uncertainItems[0].id);
      setCurrentTab('categorize');
      setIsConfirmQueueOpen(true);
    }
  };

  // On-demand Bank API Sync (uses live Plaid sync when connected; preserves exact uploaded statement balances)
  const handleSyncAllBanks = async () => {
    setIsSyncingBanks(true);
    try {
      let shouldSyncPlaid = bankAccounts.some(a => a.connectionType === 'plaid');
      if (!shouldSyncPlaid) {
        const statusRes = await fetch(
          `/api/bank/plaid/status?userId=${encodeURIComponent(profile.uid)}`
        ).catch(() => null);
        if (
          statusRes &&
          statusRes.ok &&
          statusRes.headers.get('content-type')?.includes('application/json')
        ) {
          const statusData = await statusRes.json();
          shouldSyncPlaid = Boolean(statusData.configured && statusData.connectedItemsCount > 0);
        }
      }

      if (shouldSyncPlaid) {
        const res = await fetch('/api/bank/plaid/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ userId: profile.uid })
        });
        if (res.ok && res.headers.get('content-type')?.includes('application/json')) {
          const data = await res.json();
          if (Array.isArray(data.accounts) && data.accounts.length > 0) {
            const plaidAccounts = data.accounts as BankAccount[];
            const plaidMap = new Map<string, BankAccount>(
              plaidAccounts.map((a) => [a.id, a])
            );
            setBankAccounts(prev => {
              const existingIds = new Set(prev.map(a => a.id));
              const updatedExisting = prev.map(acc =>
                plaidMap.has(acc.id)
                  ? plaidMap.get(acc.id)!
                  : acc.connectionType === 'statement-export' || acc.connectionType === 'manual'
                  ? acc
                  : { ...acc, lastSyncedAt: 'Just now', status: 'connected' as const }
              );
              const addedNew = plaidAccounts.filter(a => !existingIds.has(a.id));
              return [...updatedExisting, ...addedNew];
            });
          }
          mergeSyncedTransactions(data.addedTransactions || [], data.removedTransactionIds || []);
          setIsSyncingBanks(false);
          return;
        }
      }

      setTimeout(() => {
        setBankAccounts(prev =>
          prev.map(acc =>
            acc.connectionType === 'statement-export' || acc.connectionType === 'manual'
              ? acc
              : {
                  ...acc,
                  lastSyncedAt: 'Just now',
                  status: 'connected'
                }
          )
        );
        setIsSyncingBanks(false);
      }, 800);
    } catch (err) {
      console.warn('Bank sync error:', err);
      setIsSyncingBanks(false);
    }
  };

  // Receipt Handlers
  const handleAddReceipt = (rec: Omit<Receipt, 'id'>): Receipt => {
    const created: Receipt = {
      ...rec,
      id: `rec-${Date.now()}`
    };
    setReceipts(prev => [created, ...prev]);
    return created;
  };

  const handleUpdateReceipt = (updated: Receipt) => {
    setReceipts(prev => prev.map(r => r.id === updated.id ? updated : r));
  };

  const handleDeleteReceipt = (id: string) => {
    setReceipts(prev => prev.filter(r => r.id !== id));
  };

  // Sync newly confirmed transactions back to their source MonthlyReport if queued from a report upload
  const syncConfirmedTransactionsToReports = (confirmedTxs: Transaction[]) => {
    const readyTxs = confirmedTxs.filter(
      tx => tx.isCategorized && !tx.needsConfirmation && pendingReportByTxId[tx.id]
    );
    if (readyTxs.length === 0) return;

    const groupedByReport: Record<string, Transaction[]> = {};
    readyTxs.forEach(tx => {
      const repId = pendingReportByTxId[tx.id];
      if (!groupedByReport[repId]) groupedByReport[repId] = [];
      groupedByReport[repId].push(tx);
    });

    setMonthlyReports(prev =>
      prev.map(rep => {
        const items = groupedByReport[rep.id];
        return items ? applyTransactionsToMonthlyReport(rep, items) : rep;
      })
    );

    setPendingReportByTxId(prev => {
      const next = { ...prev };
      readyTxs.forEach(tx => delete next[tx.id]);
      return next;
    });
  };

  // Transaction Category Update & Creation
  const handleUpdateTransaction = (updatedTx: Transaction) => {
    setTransactions(prev => prev.map(t => t.id === updatedTx.id ? updatedTx : t));
    syncConfirmedTransactionsToReports([updatedTx]);
  };

  const handleUpdateTransactions = (updatedTxs: Transaction[]) => {
    const updatedMap = new Map(updatedTxs.map(t => [t.id, t]));
    setTransactions(prev => prev.map(t => updatedMap.get(t.id) || t));
    syncConfirmedTransactionsToReports(updatedTxs);
  };

  const handleAddTransaction = (newTx: Omit<Transaction, 'id'>) => {
    const created: Transaction = {
      ...newTx,
      id: `${Math.floor(1000000000 + Math.random() * 9000000000)}`
    };
    setTransactions(prev => [created, ...prev]);
  };

  // Dynamic Page Title
  const getPageTitle = () => {
    switch (currentTab) {
      case 'dashboard': return 'DASHBOARD';
      case 'monthly-reports': return 'MONTHLY REPORT(S)';
      case 'discharge-pathway': return 'PATHWAY TO DISCHARGE';
      case 'simulator': return 'SURPLUS SIMULATOR';
      case 'spending-trends': return 'SPENDING TRENDS & GOALS';
      case 'bank-accounts': return 'BANK ACCOUNT(S)';
      case 'receipts': return 'DOCUMENTS, PRESCRIPTIONS & RECEIPTS';
      case 'categorize': return 'CATEGORIZE';
      case 'user-profile': return 'USER PROFILE';
      case 'support': return 'SUPPORT';
      case 'litbot': return 'LITBOT';
      default: return 'DASHBOARD';
    }
  };

  return (
    <div className="min-h-screen bg-[#242031] text-slate-100 flex flex-col lg:flex-row antialiased">
      {/* Left Sidebar */}
      <Sidebar
        currentTab={currentTab}
        onSelectTab={setCurrentTab}
        profile={profile}
        onOpenEmailLog={() => setIsEmailModalOpen(true)}
        onLogout={handleLogout}
        onOpenCompliance={() => setIsComplianceOpen(true)}
      />

      {/* Main App Content Area */}
      <main className="flex-1 flex flex-col min-w-0 bg-[#242031] pb-12 overflow-y-auto">
        <Header
          title={getPageTitle()}
          mobileTitle={currentTab === 'receipts' ? 'DOCS & RECEIPTS' : undefined}
          profile={profile}
          unreadDispatchesCount={emailDispatches.length}
          onOpenEmailLog={() => setIsEmailModalOpen(true)}
          onSyncBankAccounts={currentTab === 'dashboard' || currentTab === 'bank-accounts' ? handleSyncAllBanks : undefined}
          isSyncing={isSyncingBanks}
          currentTab={currentTab}
          onSelectTab={setCurrentTab}
          onLogout={handleLogout}
          onOpenCompliance={() => setIsComplianceOpen(true)}
          onNewTransaction={currentTab === 'categorize' ? () => setIsNewTxModalOpen(true) : undefined}
          onUploadReceipt={currentTab === 'receipts' ? () => setIsUploadReceiptModalOpen(true) : undefined}
        />

        {/* View Routing */}
        <div className="flex-1">
          {currentTab === 'dashboard' && (
            <DashboardView
              profile={profile}
              bankAccounts={bankAccounts}
              transactions={transactions}
              monthlyReports={monthlyReports}
              receipts={receipts}
              onUpdateTransaction={handleUpdateTransaction}
              onAddReceipt={handleAddReceipt}
              onNavigateToReports={() => setCurrentTab('monthly-reports')}
              onNavigateToBankAccounts={() => setCurrentTab('bank-accounts')}
              onNavigateToCategorize={() => setCurrentTab('categorize')}
              onNavigateToSpendingTrends={() => setCurrentTab('spending-trends')}
              onSyncBankAccounts={handleSyncAllBanks}
              isSyncing={isSyncingBanks}
            />
          )}

          {currentTab === 'monthly-reports' && (
            <MonthlyReportView
              reports={monthlyReports}
              currentReportId={currentReportId}
              onSelectReport={setCurrentReportId}
              profile={profile}
              receipts={receipts}
              transactions={transactions}
              onUpdateReport={handleUpdateReport}
              onSubmitReportToLIT={handleSubmitMonthlyReport}
              onNavigateToProfile={() => setCurrentTab('user-profile')}
              onImportStatementTransactions={handleImportReportStatementTransactions}
            />
          )}

          {currentTab === 'discharge-pathway' && (
            <DischargePathwayView
              profile={profile}
              monthlyReports={monthlyReports}
              receipts={receipts}
              onNavigateToReports={() => setCurrentTab('monthly-reports')}
              onNavigateToSimulator={() => setCurrentTab('simulator')}
            />
          )}

          {currentTab === 'simulator' && (
            <SurplusSimulatorView
              profile={profile}
              activeReport={monthlyReports.find(r => r.id === currentReportId) || monthlyReports[0]}
              onNavigateToReports={() => setCurrentTab('monthly-reports')}
              onNavigateToPathway={() => setCurrentTab('discharge-pathway')}
            />
          )}

          {currentTab === 'spending-trends' && (
            <SpendingTrendsView
              reports={monthlyReports}
              profile={profile}
              goals={goals}
              onAddGoal={handleAddGoal}
              onUpdateGoal={handleUpdateGoal}
              onDeleteGoal={handleDeleteGoal}
              onNavigateToReports={() => setCurrentTab('monthly-reports')}
            />
          )}

          {currentTab === 'bank-accounts' && (
            <BankAccountsView
              userId={profile.uid}
              bankAccounts={bankAccounts}
              onAddAccount={handleAddBankAccount}
              onUpdateAccount={handleUpdateBankAccount}
              onDeleteAccount={handleDeleteBankAccount}
              onSyncAll={handleSyncAllBanks}
              isSyncing={isSyncingBanks}
              onPlaidConnected={handlePlaidConnected}
              onStatementImported={handleStatementImported}
              onNavigateToCategorize={() => setCurrentTab('categorize')}
            />
          )}

          {currentTab === 'receipts' && (
            <ReceiptsView
              receipts={receipts}
              onAddReceipt={handleAddReceipt}
              onUpdateReceipt={handleUpdateReceipt}
              onDeleteReceipt={handleDeleteReceipt}
              profile={profile}
              monthlyReports={monthlyReports}
              isUploadModalOpen={isUploadReceiptModalOpen}
              onCloseUploadModal={() => setIsUploadReceiptModalOpen(false)}
              onOpenUploadModal={() => setIsUploadReceiptModalOpen(true)}
            />
          )}

          {currentTab === 'categorize' && (
            <CategorizeView
              transactions={transactions}
              receipts={receipts}
              onUpdateTransaction={handleUpdateTransaction}
              onUpdateTransactions={handleUpdateTransactions}
              onAddTransaction={handleAddTransaction}
              onAddReceipt={handleAddReceipt}
              isNewTxModalOpen={isNewTxModalOpen}
              onCloseNewTxModal={() => setIsNewTxModalOpen(false)}
              onOpenNewTxModal={() => setIsNewTxModalOpen(true)}
              isConfirmQueueOpen={isConfirmQueueOpen}
              initialConfirmTxId={confirmQueueStartTxId}
              onOpenConfirmQueue={(txId) => {
                setConfirmQueueStartTxId(txId ?? null);
                setIsConfirmQueueOpen(true);
              }}
              onCloseConfirmQueue={() => {
                setIsConfirmQueueOpen(false);
                setConfirmQueueStartTxId(null);
              }}
            />
          )}

          {currentTab === 'user-profile' && (
            <UserProfileView
              profile={profile}
              lits={lits}
              onSaveProfile={handleSaveProfile}
              onCancel={() => setCurrentTab('dashboard')}
            />
          )}

          {currentTab === 'support' && (
            <SupportView
              profile={profile}
            />
          )}

          {currentTab === 'litbot' && (
            <LitBotView
              profile={profile}
              activeReport={monthlyReports.find(r => r.id === currentReportId) || monthlyReports[0]}
              receipts={receipts}
              transactions={transactions}
              accounts={bankAccounts}
              onNavigateToReports={() => setCurrentTab('monthly-reports')}
            />
          )}
        </div>
      </main>

      {/* Automated LIT Email Dispatch Toast Notification */}
      {latestDispatchToast && (
        <div 
          onClick={() => {
            setActiveDispatchForModal(latestDispatchToast);
            setIsEmailModalOpen(true);
            setLatestDispatchToast(null);
          }}
          className="fixed bottom-6 right-6 max-w-md bg-[#1d1a27] text-white border-2 border-[#b6b3ff] rounded-2xl p-4 shadow-2xl z-50 cursor-pointer animate-in slide-in-from-bottom duration-300 flex items-start gap-3.5 hover:bg-[#282436] transition"
        >
          <div className="w-9 h-9 rounded-xl bg-[#AEBBFD] text-[#3B3B3B] border border-[#010101] flex items-center justify-center shrink-0">
            <MailIcon className="w-5 h-5" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] font-black uppercase text-[#b6b3ff] tracking-wider">
                Automated LIT Dispatch Sent
              </span>
              <span className="text-[10px] text-slate-400">Just now</span>
            </div>
            <div className="text-xs font-bold text-white truncate">
              {latestDispatchToast.subject}
            </div>
            <div className="text-[11px] text-slate-300 mt-0.5 truncate">
              Delivered to: {latestDispatchToast.recipientEmail} ({latestDispatchToast.recipientName?.split(',')[0]})
            </div>
            <div className="text-[10px] text-[#fbf050] font-bold mt-1.5 underline">
              Click to view transmission record &rarr;
            </div>
          </div>
        </div>
      )}

      {/* LIT Email Dispatch History & Inspector Modal */}
      <EmailDispatchModal
        dispatches={emailDispatches}
        isOpen={isEmailModalOpen}
        onClose={() => setIsEmailModalOpen(false)}
        activeDispatch={activeDispatchForModal}
      />

      {/* Canadian PIPEDA & OSB Compliance Modal */}
      <ComplianceModal
        isOpen={isComplianceOpen}
        onClose={() => setIsComplianceOpen(false)}
        profile={profile}
        reports={monthlyReports}
        bankAccounts={bankAccounts}
        transactions={transactions}
        receipts={receipts}
        onPurgeData={handlePurgeLocalData}
      />

      {/* Sign In / Auth Modal */}
      <AuthModal
        isOpen={isAuthModalOpen}
        onClose={() => setIsAuthModalOpen(false)}
        onLoginSuccess={() => {
          setIsAuthenticated(true);
          setIsAuthModalOpen(false);
        }}
      />
    </div>
  );
}
