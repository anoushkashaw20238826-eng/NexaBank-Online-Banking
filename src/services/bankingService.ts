import {
  collection,
  doc,
  getDoc,
  getDocs,
  limit,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  deleteDoc,
  where,
  writeBatch,
  Timestamp,
} from 'firebase/firestore';
import type { User } from 'firebase/auth';
import { auth, db, handleFirestoreError, OperationType } from '../lib/firebase';
import type {
  AuditLog,
  BankAccount,
  BankAccountStatus,
  BankAccountType,
  BankCard,
  BankNotification,
  Beneficiary,
  BillCategory,
  BillPayment,
  CardNetwork,
  CardStatus,
  CardType,
  Complaint,
  ComplaintCategory,
  ComplaintStatus,
  LoginEvent,
  NotificationType,
  Transaction,
  TransactionCategory,
  UserAccountStatus,
  UserProfile,
} from '../types/banking';
import { generateId, generateUniqueAccountNumber, maskAccountNumber } from '../utils/formatters';

export const ADMIN_EMAIL = 'anoushkashaw353@gmail.com';

async function getIdTokenOrThrow(): Promise<string> {
  const user = auth.currentUser;
  if (!user) throw new Error('You must be signed in to continue.');
  return user.getIdToken();
}

export async function recordLoginEvent(
  uid: string,
  email: string,
  status: 'Success' | 'Failed' | 'Locked',
  deviceLabel?: string
): Promise<void> {
  const eventId = generateId('login');
  const label = deviceLabel || `${navigator.platform || 'Web'} · Browser Session`;
  try {
    await setDoc(doc(db, 'loginEvents', eventId), {
      eventId,
      uid,
      email,
      status,
      deviceLabel: label.slice(0, 120),
      timestamp: serverTimestamp(),
    });
  } catch {
    // Non-blocking audit log during sign-in edge states
  }
}

export async function createNotification(params: {
  ownerUid: string;
  type: NotificationType;
  title: string;
  message: string;
}): Promise<void> {
  const notificationId = generateId('notif');
  const path = 'notifications';
  try {
    await setDoc(doc(db, path, notificationId), {
      notificationId,
      ownerUid: params.ownerUid,
      type: params.type,
      title: params.title.slice(0, 120),
      message: params.message.slice(0, 400),
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${notificationId}`);
  }
}

export async function createAuditLog(params: {
  actorUid: string;
  actorEmail: string;
  action: string;
  resourceType: string;
  resourceId: string;
  details?: string;
}): Promise<void> {
  const logId = generateId('audit');
  const path = 'auditLogs';
  try {
    await setDoc(doc(db, path, logId), {
      logId,
      actorUid: params.actorUid,
      actorEmail: params.actorEmail,
      action: params.action.slice(0, 100),
      resourceType: params.resourceType.slice(0, 60),
      resourceId: params.resourceId.slice(0, 128),
      details: (params.details || '').slice(0, 400),
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `${path}/${logId}`);
  }
}

export async function initializeCustomerProfile(
  user: User,
  extra?: { fullName?: string; phone?: string; dob?: string; address?: string }
): Promise<UserProfile> {
  const userRef = doc(db, 'users', user.uid);
  let snap;
  try {
    snap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
  }

  if (snap.exists()) {
    return snap.data() as UserProfile;
  }

  const email = user.email || '';
  const isBootstrappedAdmin = email.toLowerCase() === ADMIN_EMAIL;
  const fullName = (extra?.fullName || user.displayName || email.split('@')[0] || 'NexaBank Customer').slice(0, 100);
  const role = isBootstrappedAdmin ? 'admin' : 'customer';

  const accountId = generateId('acc');
  const accountNumber = generateUniqueAccountNumber();

  const batch1 = writeBatch(db);
  batch1.set(userRef, {
    uid: user.uid,
    fullName,
    email,
    phone: (extra?.phone || user.phoneNumber || '').slice(0, 30),
    dob: (extra?.dob || '').slice(0, 20),
    address: (extra?.address || '').slice(0, 300),
    role,
    profileImage: (user.photoURL || '').slice(0, 500),
    accountStatus: 'active',
    mfaEnabled: false,
    emailAlerts: true,
    loginAlerts: true,
    transactionAlerts: true,
    isDemo: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch1.set(doc(db, 'accounts', accountId), {
    accountId,
    ownerUid: user.uid,
    accountNumber,
    accountType: 'Savings',
    currency: 'INR',
    balanceInPaise: 1000000, // ₹10,000.00 simulated opening balance
    status: 'Active',
    interestRateBps: 350,
    accountLabel: 'Primary Savings',
    isDemo: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch1.set(doc(db, 'accountDirectory', accountNumber), {
    accountId,
    accountNumber,
    ownerUid: user.uid,
    ownerDisplayName: fullName,
    accountType: 'Savings',
    status: 'Active',
    createdAt: serverTimestamp(),
  });

  try {
    await batch1.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `users/${user.uid}`);
  }

  // Create starter debit card & welcome notification after account exists
  const cardId = generateId('card');
  const last4 = accountNumber.slice(-4);
  try {
    await setDoc(doc(db, 'cards', cardId), {
      cardId,
      ownerUid: user.uid,
      linkedAccountId: accountId,
      cardholderName: fullName.toUpperCase(),
      maskedCardNumber: `4532 •••• •••• ${last4}`,
      cardType: 'Debit',
      network: 'RuPay',
      expiryMonth: 8,
      expiryYear: 2030,
      status: 'Active',
      spendingLimitInPaise: 5000000,
      spentThisMonthInPaise: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `cards/${cardId}`);
  }

  await createNotification({
    ownerUid: user.uid,
    type: 'account_alert',
    title: 'Welcome to NexaBank Sandbox',
    message: `Your simulated Savings account ${maskAccountNumber(accountNumber)} has been opened with ₹10,000.00 test balance.`,
  });

  await recordLoginEvent(user.uid, email, 'Success');

  const createdSnap = await getDoc(userRef);
  return createdSnap.data() as UserProfile;
}

export async function fetchUserProfile(uid: string): Promise<UserProfile | null> {
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() ? (snap.data() as UserProfile) : null;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}`);
  }
}

export async function updateUserProfile(
  uid: string,
  updates: Partial<Pick<UserProfile, 'fullName' | 'phone' | 'dob' | 'address' | 'profileImage' | 'mfaEnabled' | 'emailAlerts' | 'loginAlerts' | 'transactionAlerts'>>
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', uid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
  }
}

export async function fetchUserAccounts(uid: string): Promise<BankAccount[]> {
  try {
    const q = query(collection(db, 'accounts'), where('ownerUid', '==', uid), limit(25));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as BankAccount);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'accounts');
  }
}

export async function createBankAccount(params: {
  ownerUid: string;
  ownerDisplayName: string;
  accountType: BankAccountType;
  accountLabel?: string;
}): Promise<BankAccount> {
  const accountId = generateId('acc');
  const accountNumber = generateUniqueAccountNumber();
  const interestRates: Record<BankAccountType, number> = {
    Savings: 350,
    Current: 0,
    Salary: 325,
    'Fixed Deposit': 710,
  };
  const initialBalance = params.accountType === 'Fixed Deposit' ? 0 : 1000000;

  const batch = writeBatch(db);
  batch.set(doc(db, 'accounts', accountId), {
    accountId,
    ownerUid: params.ownerUid,
    accountNumber,
    accountType: params.accountType,
    currency: 'INR',
    balanceInPaise: initialBalance,
    status: 'Active',
    interestRateBps: interestRates[params.accountType],
    accountLabel: (params.accountLabel || `${params.accountType} Account`).slice(0, 60),
    isDemo: false,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch.set(doc(db, 'accountDirectory', accountNumber), {
    accountId,
    accountNumber,
    ownerUid: params.ownerUid,
    ownerDisplayName: params.ownerDisplayName.slice(0, 100),
    accountType: params.accountType,
    status: 'Active',
    createdAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    await createNotification({
      ownerUid: params.ownerUid,
      type: 'account_alert',
      title: `New ${params.accountType} Account Opened`,
      message: `Simulated account ${maskAccountNumber(accountNumber)} is now active.`,
    });
    const created = await getDoc(doc(db, 'accounts', accountId));
    return created.data() as BankAccount;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `accounts/${accountId}`);
  }
}

export async function lookupAccountByNumber(accountNumber: string): Promise<{
  accountId: string;
  accountNumber: string;
  ownerUid: string;
  ownerDisplayName: string;
  accountType: BankAccountType;
  status: BankAccountStatus;
} | null> {
  const clean = accountNumber.trim().toUpperCase();
  if (!/^NXB[0-9]{9,13}$/.test(clean)) return null;
  try {
    const snap = await getDoc(doc(db, 'accountDirectory', clean));
    return snap.exists()
      ? (snap.data() as {
          accountId: string;
          accountNumber: string;
          ownerUid: string;
          ownerDisplayName: string;
          accountType: BankAccountType;
          status: BankAccountStatus;
        })
      : null;
  } catch {
    return null;
  }
}

export async function fetchUserTransactions(uid: string): Promise<Transaction[]> {
  try {
    const sentQ = query(
      collection(db, 'transactions'),
      where('senderUid', '==', uid),
      limit(100)
    );
    const recvQ = query(
      collection(db, 'transactions'),
      where('receiverUid', '==', uid),
      limit(100)
    );
    const [sentSnap, recvSnap] = await Promise.all([getDocs(sentQ), getDocs(recvQ)]);
    const map = new Map<string, Transaction>();
    sentSnap.docs.forEach((d) => {
      const data = d.data() as Transaction;
      map.set(data.transactionId, data);
    });
    recvSnap.docs.forEach((d) => {
      const data = d.data() as Transaction;
      map.set(data.transactionId, data);
    });
    return Array.from(map.values()).sort((a, b) => {
      const ta = (a.createdAt as { seconds?: number })?.seconds || 0;
      const tb = (b.createdAt as { seconds?: number })?.seconds || 0;
      return tb - ta;
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'transactions');
  }
}

export async function executeSimulatedTransfer(params: {
  sourceAccountId: string;
  destinationAccountNumber: string;
  recipientName: string;
  amountInPaise: number;
  transferType: 'Own Transfer' | 'Internal Transfer' | 'Beneficiary Transfer';
  description: string;
  idempotencyKey: string;
}): Promise<Transaction> {
  const token = await getIdTokenOrThrow();
  const uid = auth.currentUser!.uid;

  // Step 1: Server-side validation & idempotency claim
  const validateRes = await fetch('/api/validate/transfer', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      sourceAccountId: params.sourceAccountId,
      destinationAccountNumber: params.destinationAccountNumber,
      transferType: params.transferType,
      amountInPaise: params.amountInPaise,
      description: params.description,
      idempotencyKey: params.idempotencyKey,
    }),
  });

  const validateData = await validateRes.json();
  if (!validateRes.ok) {
    throw new Error(validateData.error || 'Transfer validation failed.');
  }

  const cleanDestNum = params.destinationAccountNumber.trim().toUpperCase();
  const directoryEntry = await lookupAccountByNumber(cleanDestNum);
  const txId = generateId('tx');

  // Step 2: Atomic Firestore transaction
  try {
    const createdTx = await runTransaction(db, async (transaction) => {
      const sourceRef = doc(db, 'accounts', params.sourceAccountId);
      const sourceSnap = await transaction.get(sourceRef);
      if (!sourceSnap.exists()) {
        throw new Error('Source account not found.');
      }
      const sourceAccount = sourceSnap.data() as BankAccount;
      if (sourceAccount.ownerUid !== uid) {
        throw new Error('You do not own the selected source account.');
      }
      if (sourceAccount.status !== 'Active') {
        throw new Error(`Source account is currently ${sourceAccount.status}.`);
      }
      if (sourceAccount.accountNumber === cleanDestNum) {
        throw new Error('Source and destination accounts cannot be identical.');
      }
      if (sourceAccount.balanceInPaise < params.amountInPaise) {
        throw new Error('Insufficient available balance for this transfer.');
      }

      let destSnap = null;
      let destRef = null;
      if (directoryEntry) {
        destRef = doc(db, 'accounts', directoryEntry.accountId);
        destSnap = await transaction.get(destRef);
        if (!destSnap.exists()) {
          throw new Error('Destination internal account could not be found.');
        }
        const destAccount = destSnap.data() as BankAccount;
        if (destAccount.status !== 'Active') {
          throw new Error(`Recipient account is currently ${destAccount.status}.`);
        }
      }

      const receiverUid = destSnap ? (destSnap.data() as BankAccount).ownerUid : uid;
      const destAccountId = destSnap ? (destSnap.data() as BankAccount).accountId : cleanDestNum;
      const counterpartyName = destSnap
        ? directoryEntry!.ownerDisplayName
        : params.recipientName.trim();

      const txPayload: Record<string, unknown> = {
        transactionId: txId,
        senderUid: uid,
        receiverUid,
        sourceAccountId: sourceAccount.accountId,
        destinationAccountId: destAccountId,
        sourceAccountNumber: sourceAccount.accountNumber,
        destinationAccountNumber: cleanDestNum,
        counterpartyName: counterpartyName.slice(0, 100),
        amountInPaise: params.amountInPaise,
        transactionType: params.transferType,
        category: 'Money Sent',
        description: validateData.sanitizedDescription,
        status: 'Successful',
        referenceNumber: validateData.referenceNumber,
        idempotencyKey: params.idempotencyKey,
        flaggedSuspicious: false,
        createdAt: serverTimestamp(),
      };

      // Write transaction record first in atomic batch
      transaction.set(doc(db, 'transactions', txId), txPayload);

      // Debit source account
      transaction.update(sourceRef, {
        balanceInPaise: sourceAccount.balanceInPaise - params.amountInPaise,
        lastTxId: txId,
        updatedAt: serverTimestamp(),
      });

      // Credit destination account if internal NexaBank account
      if (destRef && destSnap) {
        const destAccount = destSnap.data() as BankAccount;
        transaction.update(destRef, {
          balanceInPaise: destAccount.balanceInPaise + params.amountInPaise,
          lastTxId: txId,
          updatedAt: serverTimestamp(),
        });
      }

      return txPayload;
    });

    await createNotification({
      ownerUid: uid,
      type: 'transfer_sent',
      title: 'Simulated Transfer Successful',
      message: `Sent ₹${(params.amountInPaise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })} to ${params.recipientName} (Ref: ${validateData.referenceNumber}).`,
    });

    if (directoryEntry && directoryEntry.ownerUid !== uid) {
      await createNotification({
        ownerUid: directoryEntry.ownerUid,
        type: 'money_received',
        title: 'Funds Received',
        message: `Received ₹${(params.amountInPaise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })} into ${maskAccountNumber(directoryEntry.accountNumber)} (Ref: ${validateData.referenceNumber}).`,
      });
    }

    await createAuditLog({
      actorUid: uid,
      actorEmail: auth.currentUser?.email || '',
      action: 'FUND_TRANSFER',
      resourceType: 'transaction',
      resourceId: txId,
      details: `${params.transferType} · Ref ${validateData.referenceNumber}`,
    });

    const freshSnap = await getDoc(doc(db, 'transactions', txId));
    return (freshSnap.exists() ? freshSnap.data() : createdTx) as Transaction;
  } catch (error) {
    if (error instanceof Error && !error.message.includes('Missing or insufficient permissions')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `transactions/${txId}`);
  }
}

export async function depositTestFunds(
  accountId: string,
  amountInPaise: number,
  note = 'Simulated Sandbox Top-up'
): Promise<Transaction> {
  const uid = auth.currentUser?.uid;
  if (!uid) throw new Error('Sign in required.');
  if (!Number.isInteger(amountInPaise) || amountInPaise <= 0 || amountInPaise > 5000000) {
    throw new Error('Simulated deposit must be between ₹1.00 and ₹50,000.00.');
  }

  const txId = generateId('dep');
  const referenceNumber = `NXB-DEP-${Date.now().toString(36).toUpperCase()}`;

  try {
    await runTransaction(db, async (tx) => {
      const accRef = doc(db, 'accounts', accountId);
      const accSnap = await tx.get(accRef);
      if (!accSnap.exists()) throw new Error('Account not found.');
      const acc = accSnap.data() as BankAccount;
      if (acc.ownerUid !== uid) throw new Error('Unauthorized account.');
      if (acc.status !== 'Active') throw new Error('Account is not active.');

      tx.set(doc(db, 'transactions', txId), {
        transactionId: txId,
        senderUid: uid,
        receiverUid: uid,
        sourceAccountId: accountId,
        destinationAccountId: accountId,
        sourceAccountNumber: 'SIMULATED-FAUCET',
        destinationAccountNumber: acc.accountNumber,
        counterpartyName: 'NexaBank Sandbox Deposit',
        amountInPaise,
        transactionType: 'Deposit',
        category: 'Deposits',
        description: note.slice(0, 200),
        status: 'Successful',
        referenceNumber,
        flaggedSuspicious: false,
        createdAt: serverTimestamp(),
      });

      tx.update(accRef, {
        balanceInPaise: acc.balanceInPaise + amountInPaise,
        lastTxId: txId,
        updatedAt: serverTimestamp(),
      });
    });

    await createNotification({
      ownerUid: uid,
      type: 'money_received',
      title: 'Simulated Deposit Credited',
      message: `₹${(amountInPaise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })} added to your account.`,
    });

    const snap = await getDoc(doc(db, 'transactions', txId));
    return snap.data() as Transaction;
  } catch (error) {
    if (error instanceof Error && !error.message.includes('Missing or insufficient permissions')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `accounts/${accountId}`);
  }
}

export async function fetchBeneficiaries(uid: string): Promise<Beneficiary[]> {
  try {
    const q = query(collection(db, 'beneficiaries'), where('ownerUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Beneficiary);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'beneficiaries');
  }
}

export async function addBeneficiary(params: {
  ownerUid: string;
  beneficiaryName: string;
  accountNumber: string;
  bankName: string;
  ifscCode: string;
}): Promise<Beneficiary> {
  const token = await getIdTokenOrThrow();
  const res = await fetch('/api/validate/beneficiary', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Beneficiary validation failed.');

  const beneficiaryId = generateId('ben');
  // 2-minute simulated cooling-off guard for newly added beneficiaries
  const coolingOffDate = new Date(Date.now() + 2 * 60 * 1000);
  try {
    await setDoc(doc(db, 'beneficiaries', beneficiaryId), {
      beneficiaryId,
      ownerUid: params.ownerUid,
      beneficiaryName: data.beneficiaryName,
      accountNumber: data.accountNumber,
      bankName: data.bankName,
      ifscCode: data.ifscCode,
      coolingOffUntil: Timestamp.fromDate(coolingOffDate),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await createNotification({
      ownerUid: params.ownerUid,
      type: 'beneficiary_added',
      title: 'Beneficiary Saved',
      message: `${data.beneficiaryName} (${maskAccountNumber(data.accountNumber)}) added. 2-minute cooling-off period applies.`,
    });

    const snap = await getDoc(doc(db, 'beneficiaries', beneficiaryId));
    return snap.data() as Beneficiary;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `beneficiaries/${beneficiaryId}`);
  }
}

export async function updateBeneficiary(
  beneficiaryId: string,
  params: { beneficiaryName: string; accountNumber: string; bankName: string; ifscCode: string }
): Promise<void> {
  const token = await getIdTokenOrThrow();
  const res = await fetch('/api/validate/beneficiary', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || 'Beneficiary validation failed.');

  try {
    await updateDoc(doc(db, 'beneficiaries', beneficiaryId), {
      beneficiaryName: data.beneficiaryName,
      accountNumber: data.accountNumber,
      bankName: data.bankName,
      ifscCode: data.ifscCode,
      coolingOffUntil: Timestamp.fromDate(new Date(Date.now() + 2 * 60 * 1000)),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `beneficiaries/${beneficiaryId}`);
  }
}

export async function removeBeneficiary(beneficiaryId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'beneficiaries', beneficiaryId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `beneficiaries/${beneficiaryId}`);
  }
}

export async function fetchBillPayments(uid: string): Promise<BillPayment[]> {
  try {
    const q = query(collection(db, 'billPayments'), where('ownerUid', '==', uid), limit(50));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as BillPayment)
      .sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number })?.seconds || 0;
        const tb = (b.createdAt as { seconds?: number })?.seconds || 0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'billPayments');
  }
}

export async function executeBillPayment(params: {
  sourceAccountId: string;
  category: BillCategory;
  billerName: string;
  consumerReference: string;
  amountInPaise: number;
  idempotencyKey: string;
}): Promise<BillPayment> {
  const token = await getIdTokenOrThrow();
  const uid = auth.currentUser!.uid;

  const res = await fetch('/api/validate/bill-payment', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify(params),
  });
  const validateData = await res.json();
  if (!res.ok) throw new Error(validateData.error || 'Bill payment validation failed.');

  const txId = generateId('tx');
  const paymentId = generateId('bill');

  try {
    await runTransaction(db, async (tx) => {
      const accRef = doc(db, 'accounts', params.sourceAccountId);
      const accSnap = await tx.get(accRef);
      if (!accSnap.exists()) throw new Error('Source account not found.');
      const acc = accSnap.data() as BankAccount;
      if (acc.ownerUid !== uid) throw new Error('Unauthorized account.');
      if (acc.status !== 'Active') throw new Error(`Account is currently ${acc.status}.`);
      if (acc.balanceInPaise < params.amountInPaise) {
        throw new Error('Insufficient balance to pay this bill.');
      }

      tx.set(doc(db, 'transactions', txId), {
        transactionId: txId,
        senderUid: uid,
        receiverUid: uid,
        sourceAccountId: acc.accountId,
        destinationAccountId: `BILLER-${params.category.replace(/\s+/g, '').toUpperCase()}`,
        sourceAccountNumber: acc.accountNumber,
        destinationAccountNumber: validateData.sanitizedConsumerReference,
        counterpartyName: validateData.sanitizedBillerName,
        amountInPaise: params.amountInPaise,
        transactionType: 'Bill Payment',
        category: 'Bill Payments',
        description: `${params.category}: ${validateData.sanitizedBillerName} (${validateData.sanitizedConsumerReference})`.slice(0, 200),
        status: 'Successful',
        referenceNumber: validateData.referenceNumber,
        idempotencyKey: params.idempotencyKey,
        flaggedSuspicious: false,
        createdAt: serverTimestamp(),
      });

      tx.update(accRef, {
        balanceInPaise: acc.balanceInPaise - params.amountInPaise,
        lastTxId: txId,
        updatedAt: serverTimestamp(),
      });
    });

    await setDoc(doc(db, 'billPayments', paymentId), {
      paymentId,
      ownerUid: uid,
      sourceAccountId: params.sourceAccountId,
      category: params.category,
      billerName: validateData.sanitizedBillerName,
      consumerReference: validateData.sanitizedConsumerReference,
      amountInPaise: params.amountInPaise,
      status: 'Successful',
      receiptNumber: validateData.receiptNumber,
      transactionId: txId,
      createdAt: serverTimestamp(),
    });

    await createNotification({
      ownerUid: uid,
      type: 'bill_payment',
      title: 'Simulated Bill Payment Paid',
      message: `Paid ₹${(params.amountInPaise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2 })} to ${validateData.sanitizedBillerName} (Receipt: ${validateData.receiptNumber}).`,
    });

    const snap = await getDoc(doc(db, 'billPayments', paymentId));
    return snap.data() as BillPayment;
  } catch (error) {
    if (error instanceof Error && !error.message.includes('Missing or insufficient permissions')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.WRITE, `billPayments/${paymentId}`);
  }
}

export async function fetchUserCards(uid: string): Promise<BankCard[]> {
  try {
    const q = query(collection(db, 'cards'), where('ownerUid', '==', uid), limit(20));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as BankCard);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'cards');
  }
}

export async function createSimulatedCard(params: {
  ownerUid: string;
  linkedAccountId: string;
  cardholderName: string;
  cardType: CardType;
  network: CardNetwork;
  spendingLimitInPaise: number;
}): Promise<BankCard> {
  const cardId = generateId('card');
  const prefix = params.network === 'Visa' ? '4111' : params.network === 'Mastercard' ? '5244' : '6074';
  const last4 = String(Math.floor(1000 + Math.random() * 9000));
  const maskedCardNumber = `${prefix} •••• •••• ${last4}`;

  try {
    await setDoc(doc(db, 'cards', cardId), {
      cardId,
      ownerUid: params.ownerUid,
      linkedAccountId: params.linkedAccountId,
      cardholderName: params.cardholderName.toUpperCase().slice(0, 100),
      maskedCardNumber,
      cardType: params.cardType,
      network: params.network,
      expiryMonth: 12,
      expiryYear: params.cardType === 'Virtual' ? 2028 : 2031,
      status: 'Active',
      spendingLimitInPaise: params.spendingLimitInPaise,
      spentThisMonthInPaise: 0,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    await createNotification({
      ownerUid: params.ownerUid,
      type: 'account_alert',
      title: `New ${params.cardType} Demo Card Issued`,
      message: `${params.network} card ending in ${last4} is now active.`,
    });

    const snap = await getDoc(doc(db, 'cards', cardId));
    return snap.data() as BankCard;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `cards/${cardId}`);
  }
}

export async function updateCardControls(
  cardId: string,
  ownerUid: string,
  updates: { status?: CardStatus; spendingLimitInPaise?: number }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'cards', cardId), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
    if (updates.status === 'Blocked') {
      await createNotification({
        ownerUid,
        type: 'card_blocked',
        title: 'Simulated Card Permanently Blocked',
        message: 'Your card has been blocked for security. Issue a replacement virtual or debit card anytime.',
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `cards/${cardId}`);
  }
}

export async function fetchNotifications(uid: string): Promise<BankNotification[]> {
  try {
    const q = query(collection(db, 'notifications'), where('ownerUid', '==', uid), limit(60));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as BankNotification)
      .sort((a, b) => {
        const ta = (a.createdAt as { seconds?: number })?.seconds || 0;
        const tb = (b.createdAt as { seconds?: number })?.seconds || 0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'notifications');
  }
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `notifications/${notificationId}`);
  }
}

export async function markAllNotificationsRead(notifications: BankNotification[]): Promise<void> {
  const unread = notifications.filter((n) => !n.isRead).slice(0, 50);
  if (unread.length === 0) return;
  const batch = writeBatch(db);
  unread.forEach((n) => {
    batch.update(doc(db, 'notifications', n.notificationId), { isRead: true });
  });
  try {
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, 'notifications');
  }
}

export async function deleteNotification(notificationId: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'notifications', notificationId));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `notifications/${notificationId}`);
  }
}

export async function fetchUserComplaints(uid: string): Promise<Complaint[]> {
  try {
    const q = query(collection(db, 'complaints'), where('ownerUid', '==', uid), limit(30));
    const snap = await getDocs(q);
    return snap.docs.map((d) => d.data() as Complaint);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'complaints');
  }
}

export async function submitComplaint(params: {
  ownerUid: string;
  ownerName: string;
  subject: string;
  category: ComplaintCategory;
  description: string;
}): Promise<Complaint> {
  const complaintId = generateId('cmp');
  try {
    await setDoc(doc(db, 'complaints', complaintId), {
      complaintId,
      ownerUid: params.ownerUid,
      ownerName: params.ownerName.slice(0, 100),
      subject: params.subject.trim().slice(0, 150),
      category: params.category,
      description: params.description.trim().slice(0, 1000),
      status: 'Open',
      adminNotes: '',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    const snap = await getDoc(doc(db, 'complaints', complaintId));
    return snap.data() as Complaint;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `complaints/${complaintId}`);
  }
}

export async function fetchLoginEvents(uid: string): Promise<LoginEvent[]> {
  try {
    const q = query(collection(db, 'loginEvents'), where('uid', '==', uid), limit(25));
    const snap = await getDocs(q);
    return snap.docs
      .map((d) => d.data() as LoginEvent)
      .sort((a, b) => {
        const ta = (a.timestamp as { seconds?: number })?.seconds || 0;
        const tb = (b.timestamp as { seconds?: number })?.seconds || 0;
        return tb - ta;
      });
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'loginEvents');
  }
}

// Customer-safe sample activity generator (scoped strictly to current user's own account)
export async function populateSampleCustomerActivity(
  uid: string,
  primaryAccount: BankAccount
): Promise<void> {
  const sampleItems: Array<{
    txType: Transaction['transactionType'];
    cat: TransactionCategory;
    desc: string;
    counterparty: string;
    amountInPaise: number;
  }> = [
    {
      txType: 'Card Payment',
      cat: 'Card Payments',
      desc: 'Metro Fresh Mart Groceries',
      counterparty: 'Metro Fresh Mart',
      amountInPaise: 245000,
    },
    {
      txType: 'Bill Payment',
      cat: 'Bill Payments',
      desc: 'BESCOM Electricity Monthly Bill',
      counterparty: 'BESCOM Power Utility',
      amountInPaise: 184000,
    },
    {
      txType: 'Card Payment',
      cat: 'Card Payments',
      desc: 'Cloud Workspace Subscription',
      counterparty: 'CloudSuite India',
      amountInPaise: 99900,
    },
    {
      txType: 'Bill Payment',
      cat: 'Bill Payments',
      desc: 'FiberNet 300Mbps Broadband',
      counterparty: 'FiberNet Telecom',
      amountInPaise: 119900,
    },
  ];

  // Execute clean individual atomic sample transactions matching single-tx Firestore balance rule
  for (const item of sampleItems) {
    const freshAcc = (await getDoc(doc(db, 'accounts', primaryAccount.accountId))).data() as BankAccount;
    if (freshAcc.balanceInPaise < item.amountInPaise) break;
    const txId = generateId('smp');
    await runTransaction(db, async (tx) => {
      const snap = await tx.get(doc(db, 'accounts', primaryAccount.accountId));
      const acc = snap.data() as BankAccount;
      tx.set(doc(db, 'transactions', txId), {
        transactionId: txId,
        senderUid: uid,
        receiverUid: uid,
        sourceAccountId: acc.accountId,
        destinationAccountId: `SIM-MERCH-${txId.slice(-4)}`,
        sourceAccountNumber: acc.accountNumber,
        destinationAccountNumber: 'SIMMERCH01',
        counterpartyName: item.counterparty,
        amountInPaise: item.amountInPaise,
        transactionType: item.txType,
        category: item.cat,
        description: item.desc,
        status: 'Successful',
        referenceNumber: `NXB-SMP-${Math.random().toString(36).slice(2, 8).toUpperCase()}`,
        flaggedSuspicious: false,
        createdAt: serverTimestamp(),
      });
      tx.update(doc(db, 'accounts', primaryAccount.accountId), {
        balanceInPaise: acc.balanceInPaise - item.amountInPaise,
        lastTxId: txId,
        updatedAt: serverTimestamp(),
      });
    });
  }

  // Also add 2 sample beneficiaries
  const ben1 = generateId('ben');
  const ben2 = generateId('ben');
  await setDoc(doc(db, 'beneficiaries', ben1), {
    beneficiaryId: ben1,
    ownerUid: uid,
    beneficiaryName: 'Aarav Mehta (Demo)',
    accountNumber: 'NXB1002003001',
    bankName: 'NexaBank Digital',
    ifscCode: 'NXBK0001001',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  await setDoc(doc(db, 'beneficiaries', ben2), {
    beneficiaryId: ben2,
    ownerUid: uid,
    beneficiaryName: 'Priya Nair (Demo)',
    accountNumber: 'NXB1002003002',
    bankName: 'NexaBank Digital',
    ifscCode: 'NXBK0001002',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
}

// Admin APIs (verified by Firestore security rules)
export async function adminFetchOverviewData(): Promise<{
  users: UserProfile[];
  accounts: BankAccount[];
  transactions: Transaction[];
  complaints: Complaint[];
  auditLogs: AuditLog[];
  loginEvents: LoginEvent[];
}> {
  try {
    const [usersSnap, accSnap, txSnap, cmpSnap, logSnap, loginSnap] = await Promise.all([
      getDocs(query(collection(db, 'users'), limit(100))),
      getDocs(query(collection(db, 'accounts'), limit(100))),
      getDocs(query(collection(db, 'transactions'), orderBy('createdAt', 'desc'), limit(100))),
      getDocs(query(collection(db, 'complaints'), limit(100))),
      getDocs(query(collection(db, 'auditLogs'), orderBy('timestamp', 'desc'), limit(100))),
      getDocs(query(collection(db, 'loginEvents'), orderBy('timestamp', 'desc'), limit(100))),
    ]);

    return {
      users: usersSnap.docs.map((d) => d.data() as UserProfile),
      accounts: accSnap.docs.map((d) => d.data() as BankAccount),
      transactions: txSnap.docs.map((d) => d.data() as Transaction),
      complaints: cmpSnap.docs.map((d) => d.data() as Complaint),
      auditLogs: logSnap.docs.map((d) => d.data() as AuditLog),
      loginEvents: loginSnap.docs.map((d) => d.data() as LoginEvent),
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, 'admin-overview');
  }
}

export async function adminUpdateUserStatus(
  targetUid: string,
  accountStatus: UserAccountStatus,
  actorUid: string,
  actorEmail: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'users', targetUid), {
      accountStatus,
      updatedAt: serverTimestamp(),
    });
    await createAuditLog({
      actorUid,
      actorEmail,
      action: `USER_STATUS_${accountStatus.toUpperCase()}`,
      resourceType: 'user',
      resourceId: targetUid,
      details: `Updated customer account status to ${accountStatus}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `users/${targetUid}`);
  }
}

export async function adminUpdateAccountStatus(
  accountId: string,
  status: BankAccountStatus,
  actorUid: string,
  actorEmail: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'accounts', accountId), {
      status,
      updatedAt: serverTimestamp(),
    });
    await createAuditLog({
      actorUid,
      actorEmail,
      action: `ACCOUNT_STATUS_${status.toUpperCase()}`,
      resourceType: 'account',
      resourceId: accountId,
      details: `Changed simulated bank account status to ${status}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `accounts/${accountId}`);
  }
}

export async function adminFlagTransaction(
  transactionId: string,
  flaggedSuspicious: boolean,
  actorUid: string,
  actorEmail: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'transactions', transactionId), {
      flaggedSuspicious,
    });
    await createAuditLog({
      actorUid,
      actorEmail,
      action: flaggedSuspicious ? 'FLAG_SUSPICIOUS_TX' : 'CLEAR_SUSPICIOUS_TX',
      resourceType: 'transaction',
      resourceId: transactionId,
      details: flaggedSuspicious
        ? 'Flagged transaction for compliance review'
        : 'Cleared suspicious transaction flag',
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `transactions/${transactionId}`);
  }
}

export async function adminUpdateComplaint(
  complaintId: string,
  status: ComplaintStatus,
  adminNotes: string,
  actorUid: string,
  actorEmail: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'complaints', complaintId), {
      status,
      adminNotes: adminNotes.slice(0, 500),
      updatedAt: serverTimestamp(),
    });
    await createAuditLog({
      actorUid,
      actorEmail,
      action: `COMPLAINT_${status.replace(/\s+/g, '_').toUpperCase()}`,
      resourceType: 'complaint',
      resourceId: complaintId,
      details: `Updated complaint to ${status}`,
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `complaints/${complaintId}`);
  }
}

export async function seedDemoEnvironment(adminUser: UserProfile): Promise<{ seeded: boolean }> {
  const sentinelRef = doc(db, 'meta', 'demoSeed');
  const sentinelSnap = await getDoc(sentinelRef);
  if (sentinelSnap.exists()) {
    return { seeded: false };
  }

  const demoCustomers = [
    {
      uid: 'demo_cust_aarav',
      fullName: 'Aarav Mehta',
      email: 'aarav.mehta@demo.nexabank.in',
      phone: '+91 98201 44120',
      address: '402 Marine Drive Towers, Mumbai',
      accountId: 'demo_acc_aarav_1',
      accountNumber: 'NXB1002003001',
      accountType: 'Savings' as BankAccountType,
      balanceInPaise: 24850000,
    },
    {
      uid: 'demo_cust_priya',
      fullName: 'Priya Nair',
      email: 'priya.nair@demo.nexabank.in',
      phone: '+91 99012 77831',
      address: '18 Indiranagar 100ft Rd, Bengaluru',
      accountId: 'demo_acc_priya_1',
      accountNumber: 'NXB1002003002',
      accountType: 'Salary' as BankAccountType,
      balanceInPaise: 18420000,
    },
    {
      uid: 'demo_cust_rohan',
      fullName: 'Rohan Kulkarni',
      email: 'rohan.k@demo.nexabank.in',
      phone: '+91 97650 31904',
      address: '72 Koregaon Park, Pune',
      accountId: 'demo_acc_rohan_1',
      accountNumber: 'NXB1002003003',
      accountType: 'Current' as BankAccountType,
      balanceInPaise: 62900000,
    },
  ];

  const batch1 = writeBatch(db);
  demoCustomers.forEach((c) => {
    batch1.set(doc(db, 'users', c.uid), {
      uid: c.uid,
      fullName: c.fullName,
      email: c.email,
      phone: c.phone,
      dob: '1994-06-15',
      address: c.address,
      role: 'customer',
      profileImage: '',
      accountStatus: 'active',
      mfaEnabled: true,
      emailAlerts: true,
      loginAlerts: true,
      transactionAlerts: true,
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch1.set(doc(db, 'accounts', c.accountId), {
      accountId: c.accountId,
      ownerUid: c.uid,
      accountNumber: c.accountNumber,
      accountType: c.accountType,
      currency: 'INR',
      balanceInPaise: c.balanceInPaise,
      status: 'Active',
      interestRateBps: c.accountType === 'Current' ? 0 : 350,
      accountLabel: `${c.accountType} (Demo)`,
      isDemo: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch1.set(doc(db, 'accountDirectory', c.accountNumber), {
      accountId: c.accountId,
      accountNumber: c.accountNumber,
      ownerUid: c.uid,
      ownerDisplayName: c.fullName,
      accountType: c.accountType,
      status: 'Active',
      createdAt: serverTimestamp(),
    });
  });

  // 22 realistic simulated ledger entries across demo accounts
  const txConfigs: Array<{
    senderUid: string;
    receiverUid: string;
    sourceAccountId: string;
    destinationAccountId: string;
    sourceAccountNumber: string;
    destinationAccountNumber: string;
    counterpartyName: string;
    amountInPaise: number;
    transactionType: Transaction['transactionType'];
    category: TransactionCategory;
    description: string;
    status: Transaction['status'];
    flaggedSuspicious?: boolean;
  }> = [
    { senderUid: 'demo_cust_aarav', receiverUid: 'demo_cust_priya', sourceAccountId: 'demo_acc_aarav_1', destinationAccountId: 'demo_acc_priya_1', sourceAccountNumber: 'NXB1002003001', destinationAccountNumber: 'NXB1002003002', counterpartyName: 'Priya Nair', amountInPaise: 1500000, transactionType: 'Internal Transfer', category: 'Money Sent', description: 'Shared Studio Lease Split', status: 'Successful' },
    { senderUid: 'demo_cust_priya', receiverUid: 'demo_cust_rohan', sourceAccountId: 'demo_acc_priya_1', destinationAccountId: 'demo_acc_rohan_1', sourceAccountNumber: 'NXB1002003002', destinationAccountNumber: 'NXB1002003003', counterpartyName: 'Rohan Kulkarni', amountInPaise: 850000, transactionType: 'Internal Transfer', category: 'Money Sent', description: 'Design Sprint Retainer', status: 'Successful' },
    { senderUid: 'demo_cust_rohan', receiverUid: 'demo_cust_aarav', sourceAccountId: 'demo_acc_rohan_1', destinationAccountId: 'demo_acc_aarav_1', sourceAccountNumber: 'NXB1002003003', destinationAccountNumber: 'NXB1002003001', counterpartyName: 'Aarav Mehta', amountInPaise: 4200000, transactionType: 'Internal Transfer', category: 'Money Received', description: 'Vendor Invoice #408 Settlement', status: 'Successful' },
    { senderUid: 'demo_cust_aarav', receiverUid: 'demo_cust_aarav', sourceAccountId: 'demo_acc_aarav_1', destinationAccountId: 'BILLER-ELECTRICITY', sourceAccountNumber: 'NXB1002003001', destinationAccountNumber: 'BEST-992011', counterpartyName: 'BEST Electricity Mumbai', amountInPaise: 325000, transactionType: 'Bill Payment', category: 'Bill Payments', description: 'Monthly Power Utility Bill', status: 'Successful' },
    { senderUid: 'demo_cust_priya', receiverUid: 'demo_cust_priya', sourceAccountId: 'demo_acc_priya_1', destinationAccountId: 'BILLER-BROADBAND', sourceAccountNumber: 'NXB1002003002', destinationAccountNumber: 'ACT-551029', counterpartyName: 'ACT Fibernet', amountInPaise: 149900, transactionType: 'Bill Payment', category: 'Bill Payments', description: 'Gigabit Fiber Plan Renewal', status: 'Successful' },
    { senderUid: 'demo_cust_rohan', receiverUid: 'demo_cust_rohan', sourceAccountId: 'demo_acc_rohan_1', destinationAccountId: 'MERCH-AWS', sourceAccountNumber: 'NXB1002003003', destinationAccountNumber: 'CLOUD-8812', counterpartyName: 'Cloud Hosting India', amountInPaise: 1890000, transactionType: 'Card Payment', category: 'Card Payments', description: 'Monthly Infrastructure Billing', status: 'Successful' },
    { senderUid: 'demo_cust_aarav', receiverUid: 'demo_cust_aarav', sourceAccountId: 'demo_acc_aarav_1', destinationAccountId: 'MERCH-AIR', sourceAccountNumber: 'NXB1002003001', destinationAccountNumber: 'INDIGO-201', counterpartyName: 'IndiGo Airlines', amountInPaise: 785000, transactionType: 'Card Payment', category: 'Card Payments', description: 'BOM-BLR Flight Booking', status: 'Successful' },
    { senderUid: 'demo_cust_rohan', receiverUid: 'demo_cust_rohan', sourceAccountId: 'demo_acc_rohan_1', destinationAccountId: 'EXT-998120', sourceAccountNumber: 'NXB1002003003', destinationAccountNumber: 'EXT998120441', counterpartyName: 'Apex Logistics LLP', amountInPaise: 12500000, transactionType: 'Beneficiary Transfer', category: 'Money Sent', description: 'High-Value Freight Settlement', status: 'Successful', flaggedSuspicious: true },
    { senderUid: 'demo_cust_priya', receiverUid: 'demo_cust_priya', sourceAccountId: 'demo_acc_priya_1', destinationAccountId: 'BILLER-INS', sourceAccountNumber: 'NXB1002003002', destinationAccountNumber: 'LIC-771204', counterpartyName: 'HDFC Ergo Health', amountInPaise: 1940000, transactionType: 'Bill Payment', category: 'Bill Payments', description: 'Annual Health Policy Renewal', status: 'Successful' },
    { senderUid: 'demo_cust_aarav', receiverUid: 'demo_cust_aarav', sourceAccountId: 'demo_acc_aarav_1', destinationAccountId: 'demo_acc_aarav_1', sourceAccountNumber: 'PAYROLL-01', destinationAccountNumber: 'NXB1002003001', counterpartyName: 'TechCorp Payroll', amountInPaise: 18500000, transactionType: 'Deposit', category: 'Deposits', description: 'Monthly Salary Credit', status: 'Successful' },
    { senderUid: 'demo_cust_priya', receiverUid: 'demo_cust_priya', sourceAccountId: 'demo_acc_priya_1', destinationAccountId: 'demo_acc_priya_1', sourceAccountNumber: 'PAYROLL-02', destinationAccountNumber: 'NXB1002003002', counterpartyName: 'Studio Design Payroll', amountInPaise: 14200000, transactionType: 'Deposit', category: 'Deposits', description: 'Monthly Salary Credit', status: 'Successful' },
    { senderUid: 'demo_cust_aarav', receiverUid: 'demo_cust_aarav', sourceAccountId: 'demo_acc_aarav_1', destinationAccountId: 'MERCH-REF', sourceAccountNumber: 'NXB1002003001', destinationAccountNumber: 'AMZ-REFUND', counterpartyName: 'Amazon Pay India', amountInPaise: 249900, transactionType: 'Refund', category: 'Refunds', description: 'Order Cancellation Refund', status: 'Successful' },
    { senderUid: 'demo_cust_rohan', receiverUid: 'demo_cust_rohan', sourceAccountId: 'demo_acc_rohan_1', destinationAccountId: 'ATM-PUNE-04', sourceAccountNumber: 'NXB1002003003', destinationAccountNumber: 'ATM-4402', counterpartyName: 'NexaBank ATM Koregaon', amountInPaise: 1000000, transactionType: 'Withdrawal', category: 'Withdrawals', description: 'ATM Cash Withdrawal', status: 'Successful' },
    { senderUid: 'demo_cust_priya', receiverUid: 'demo_cust_priya', sourceAccountId: 'demo_acc_priya_1', destinationAccountId: 'BILLER-MOB', sourceAccountNumber: 'NXB1002003002', destinationAccountNumber: 'JIO-990127', counterpartyName: 'Jio Postpaid', amountInPaise: 79900, transactionType: 'Bill Payment', category: 'Bill Payments', description: 'Mobile Postpaid Plan', status: 'Successful' },
    { senderUid: 'demo_cust_aarav', receiverUid: 'demo_cust_aarav', sourceAccountId: 'demo_acc_aarav_1', destinationAccountId: 'MERCH-SWG', sourceAccountNumber: 'NXB1002003001', destinationAccountNumber: 'SWG-9921', counterpartyName: 'Swiggy Instamart', amountInPaise: 142500, transactionType: 'Card Payment', category: 'Card Payments', description: 'Weekly Groceries & Supplies', status: 'Successful' },
    { senderUid: 'demo_cust_rohan', receiverUid: 'demo_cust_rohan', sourceAccountId: 'demo_acc_rohan_1', destinationAccountId: 'EXT-FAIL-01', sourceAccountNumber: 'NXB1002003003', destinationAccountNumber: 'EXT009911', counterpartyName: 'Unknown Clearing House', amountInPaise: 9500000, transactionType: 'Beneficiary Transfer', category: 'Money Sent', description: 'IFSC Verification Timeout', status: 'Failed', flaggedSuspicious: true },
    { senderUid: 'demo_cust_priya', receiverUid: 'demo_cust_priya', sourceAccountId: 'demo_acc_priya_1', destinationAccountId: 'MERCH-ZEP', sourceAccountNumber: 'NXB1002003002', destinationAccountNumber: 'ZEP-4410', counterpartyName: 'Zepto Cafe', amountInPaise: 64000, transactionType: 'Card Payment', category: 'Card Payments', description: 'Coffee & Pantry Order', status: 'Successful' },
    { senderUid: 'demo_cust_aarav', receiverUid: 'demo_cust_aarav', sourceAccountId: 'demo_acc_aarav_1', destinationAccountId: 'BILLER-GAS', sourceAccountNumber: 'NXB1002003001', destinationAccountNumber: 'MGL-33102', counterpartyName: 'Mahanagar Gas', amountInPaise: 112000, transactionType: 'Bill Payment', category: 'Bill Payments', description: 'Piped Gas Utility Bill', status: 'Successful' },
    { senderUid: 'demo_cust_rohan', receiverUid: 'demo_cust_rohan', sourceAccountId: 'demo_acc_rohan_1', destinationAccountId: 'BILLER-CC', sourceAccountNumber: 'NXB1002003003', destinationAccountNumber: 'CC-8821', counterpartyName: 'Nexa Corporate Card', amountInPaise: 3250000, transactionType: 'Bill Payment', category: 'Bill Payments', description: 'Corporate Card Statement', status: 'Successful' },
    { senderUid: 'demo_cust_priya', receiverUid: 'demo_cust_priya', sourceAccountId: 'demo_acc_priya_1', destinationAccountId: 'EXT-RENT-01', sourceAccountNumber: 'NXB1002003002', destinationAccountNumber: 'RENT882011', counterpartyName: 'Suresh Menon', amountInPaise: 3800000, transactionType: 'Beneficiary Transfer', category: 'Money Sent', description: 'Monthly Apartment Rent', status: 'Pending' },
    { senderUid: 'demo_cust_aarav', receiverUid: 'demo_cust_aarav', sourceAccountId: 'demo_acc_aarav_1', destinationAccountId: 'MERCH-UBER', sourceAccountNumber: 'NXB1002003001', destinationAccountNumber: 'UBER-301', counterpartyName: 'Uber India', amountInPaise: 48500, transactionType: 'Card Payment', category: 'Card Payments', description: 'Airport Cab Commute', status: 'Successful' },
    { senderUid: 'demo_cust_rohan', receiverUid: 'demo_cust_rohan', sourceAccountId: 'demo_acc_rohan_1', destinationAccountId: 'demo_acc_rohan_1', sourceAccountNumber: 'CLIENT-902', destinationAccountNumber: 'NXB1002003003', counterpartyName: 'KiteWorks Enterprise', amountInPaise: 21500000, transactionType: 'Deposit', category: 'Deposits', description: 'Q4 Consulting Milestone', status: 'Successful' },
  ];

  txConfigs.forEach((tx, idx) => {
    const txId = `demo_tx_${idx + 1}`;
    batch1.set(doc(db, 'transactions', txId), {
      transactionId: txId,
      ...tx,
      referenceNumber: `NXB-DEMO-${1000 + idx}`,
      flaggedSuspicious: Boolean(tx.flaggedSuspicious),
      createdAt: serverTimestamp(),
    });
  });

  // Seed complaints
  batch1.set(doc(db, 'complaints', 'demo_cmp_1'), {
    complaintId: 'demo_cmp_1',
    ownerUid: 'demo_cust_rohan',
    ownerName: 'Rohan Kulkarni',
    subject: 'Duplicate merchant pre-authorization hold',
    category: 'Transaction Dispute',
    description: 'A hotel pre-authorization of ₹12,500 is showing twice on my Corporate Current account statement.',
    status: 'Open',
    adminNotes: '',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch1.set(doc(db, 'complaints', 'demo_cmp_2'), {
    complaintId: 'demo_cmp_2',
    ownerUid: 'demo_cust_priya',
    ownerName: 'Priya Nair',
    subject: 'Requesting higher virtual card limit for software licenses',
    category: 'Card Issue',
    description: 'Need temporary daily spending limit increase from ₹50,000 to ₹1,50,000 on virtual card.',
    status: 'In Review',
    adminNotes: 'Verified customer KYC profile. Reviewing spend history.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });
  batch1.set(doc(db, 'complaints', 'demo_cmp_3'), {
    complaintId: 'demo_cmp_3',
    ownerUid: 'demo_cust_aarav',
    ownerName: 'Aarav Mehta',
    subject: 'Electricity bill receipt confirmation delay',
    category: 'Bill Payment',
    description: 'BEST utility portal updated 2 hours after payment; confirming receipt synchronization.',
    status: 'Resolved',
    adminNotes: 'Confirmed settlement with utility aggregator.',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  });

  batch1.set(sentinelRef, {
    seededBy: adminUser.uid,
    seededAt: serverTimestamp(),
  });

  try {
    await batch1.commit();
    await createAuditLog({
      actorUid: adminUser.uid,
      actorEmail: adminUser.email,
      action: 'DEMO_DATASET_SEEDED',
      resourceType: 'system',
      resourceId: 'demoSeed',
      details: 'Initialized 3 demo customers, accounts, 22 transactions, and 3 support tickets',
    });
    return { seeded: true };
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'demoSeed');
  }
}
