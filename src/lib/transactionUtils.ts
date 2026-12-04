import { Transaction } from '../types';

/**
 * Determines whether a transaction requires proof of purchase or prescription
 * under the Canadian Bankruptcy and Insolvency Act (BIA) Form 65 standards.
 */
export function isProofRequiredForTransaction(tx: Transaction): boolean {
  if (tx.requiresProof) return true;

  const category = (tx.form65Category || tx.category || '').toLowerCase();
  const company = (tx.company || '').toLowerCase();

  // 1. Statutory Non-Discretionary lines always require proof
  const nonDiscretionaryLines = [
    'medical condition',
    'medical',
    'prescription',
    'dental',
    'health',
    'pharmacy',
    'child care',
    'childcare',
    'child support',
    'spousal support',
    'court',
    'fine',
    'penalty',
    'penalties',
    'condition of employment',
    'employment-related',
    'employment expenses',
    'stay lifted'
  ];

  if (nonDiscretionaryLines.some(k => category.includes(k))) {
    return true;
  }

  // 2. Pharmacy, Medical & Healthcare merchants
  const medicalMerchants = [
    'shoppers drug mart',
    'rexall',
    'pharmacy',
    'drug mart',
    'apothecary',
    'clinic',
    'medical',
    'hospital',
    'dentist',
    'dental',
    'physiotherapy',
    'optometry',
    'optometrist'
  ];

  if (medicalMerchants.some(m => company.includes(m))) {
    return true;
  }

  // 3. Childcare & Employment condition merchants
  const mandatoryMerchants = [
    'montessori',
    'daycare',
    'child care',
    'nursery',
    'work wear',
    'safety',
    'safety supply',
    'marks work wearhouse',
    'union dues'
  ];

  if (mandatoryMerchants.some(m => company.includes(m))) {
    return true;
  }

  // 4. Higher-value repair/capital purchases ($500+)
  if (tx.amount >= 500 && (category.includes('repair') || category.includes('maintenance') || category.includes('vehicle'))) {
    return true;
  }

  return false;
}

/**
 * Returns compliance guidance metadata for a transaction
 */
export function getProofRequirementInfo(tx: Transaction): {
  required: boolean;
  type: 'prescription' | 'proof_of_purchase' | 'optional';
  label: string;
  explanation: string;
} {
  const category = (tx.form65Category || tx.category || '').toLowerCase();
  const company = (tx.company || '').toLowerCase();

  const isMedical = 
    category.includes('medical') || 
    category.includes('prescription') || 
    company.includes('shoppers') || 
    company.includes('rexall') || 
    company.includes('pharmacy') ||
    company.includes('clinic');

  if (isMedical) {
    return {
      required: true,
      type: 'prescription',
      label: 'Prescription / Medical Proof Required',
      explanation: 'BIA Section 68 mandates physician prescriptions and official pharmacy invoices to qualify for medical condition deductions.'
    };
  }

  const isMandatory = isProofRequiredForTransaction(tx);
  if (isMandatory) {
    return {
      required: true,
      type: 'proof_of_purchase',
      label: 'Proof of Purchase Required',
      explanation: 'Official invoice or receipt proof is mandatory under BIA Form 65 for trustee audit reconciliation.'
    };
  }

  return {
    required: false,
    type: 'optional',
    label: 'Receipt Proof Optional',
    explanation: 'Discretionary day-to-day expenditure. Receipt proof is recommended for complete audit trails but not legally mandatory.'
  };
}

/**
 * Computes two independent 32-bit FNV-1a hashes to produce a collision-resistant
 * 7-character base-36 alphanumeric token (uppercase 0-9, A-Z).
 */
function hashTo7CharToken(input: string): string {
  let h1 = 0x811c9dc5;
  let h2 = 0x9e3779b9;
  for (let i = 0; i < input.length; i++) {
    const c = input.charCodeAt(i);
    h1 ^= c;
    h1 = Math.imul(h1, 0x01000193) >>> 0;
    h2 ^= c + (i & 0xff);
    h2 = Math.imul(h2, 0x85ebca6b) >>> 0;
  }
  const part1 = (h1 >>> 0).toString(36).toUpperCase().padStart(4, '0').slice(-4);
  const part2 = (h2 >>> 0).toString(36).toUpperCase().padStart(3, '0').slice(-3);
  return `${part1}${part2}`.slice(0, 7);
}

/**
 * Maps a raw Plaid `transaction_id` to a deterministic CleanSlate ID (`CS-XXXXXXX`).
 * Guaranteed <= 10 characters using only letters, numbers, and '-' dashes.
 */
export function toCleanSlatePlaidTransactionId(plaidTransactionId: string): string {
  const raw = String(plaidTransactionId || '').trim();
  const cleanSeed = raw.startsWith('plaid-') ? raw.slice(6) : raw;
  return `CS-${hashTo7CharToken(`plaid:${cleanSeed}`)}`;
}

/**
 * Generates a short CleanSlate transaction ID (<= 10 chars, letters/numbers/'-' only)
 * for bank statement / report-imported transactions.
 */
export function createShortCleanSlateTxId(seed?: string): string {
  const entropy = seed || `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return `CS-${hashTo7CharToken(`cs:${entropy}`)}`;
}

/**
 * Ensures any legacy Plaid or overlong transaction ID conforms to CleanSlate's
 * <= 10 character [A-Za-z0-9-] format.
 */
export function normalizeTransactionId(id: string): string {
  const raw = String(id || '').trim();
  if (!raw) return createShortCleanSlateTxId();
  if (raw.startsWith('plaid-')) {
    return toCleanSlatePlaidTransactionId(raw.slice(6));
  }
  if (/^[A-Za-z0-9-]{1,10}$/.test(raw)) {
    return raw;
  }
  return `CS-${hashTo7CharToken(raw)}`;
}

