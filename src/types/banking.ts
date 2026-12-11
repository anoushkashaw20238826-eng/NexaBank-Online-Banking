export type UserRole = 'customer' | 'admin';
export type UserAccountStatus = 'active' | 'suspended' | 'locked';
export type BankAccountType = 'Savings' | 'Current' | 'Salary' | 'Fixed Deposit';
export type BankAccountStatus = 'Active' | 'Frozen' | 'Closed';

export type TransactionType =
  | 'Own Transfer'
  | 'Internal Transfer'
  | 'Beneficiary Transfer'
  | 'Bill Payment'
  | 'Deposit'
  | 'Withdrawal'
  | 'Card Payment'
  | 'Refund';

export type TransactionCategory =
  | 'Money Sent'
  | 'Money Received'
  | 'Bill Payments'
  | 'Deposits'
  | 'Withdrawals'
  | 'Card Payments'
  | 'Refunds';

export type TransactionStatus = 'Successful' | 'Pending' | 'Failed' | 'Reversed';
export type CardType = 'Debit' | 'Virtual';
export type CardNetwork = 'RuPay' | 'Visa' | 'Mastercard';
export type CardStatus = 'Active' | 'Frozen' | 'Disabled' | 'Blocked';

export type BillCategory =
  | 'Electricity'
  | 'Water'
  | 'Internet'
  | 'Mobile Recharge'
  | 'Gas'
  | 'Broadband'
  | 'Insurance'
  | 'Credit Card Bills';

export type NotificationType =
  | 'transfer_sent'
  | 'money_received'
  | 'bill_payment'
  | 'login_alert'
  | 'password_changed'
  | 'beneficiary_added'
  | 'card_blocked'
  | 'account_alert';

export type ComplaintStatus = 'Open' | 'In Review' | 'Resolved' | 'Closed';
export type ComplaintCategory =
  | 'Transaction Dispute'
  | 'Card Issue'
  | 'Account Access'
  | 'Bill Payment'
  | 'General Support';

export interface UserProfile {
  uid: string;
  fullName: string;
  email: string;
  phone?: string;
  dob?: string;
  address?: string;
  role: UserRole;
  profileImage?: string;
  accountStatus: UserAccountStatus;
  mfaEnabled?: boolean;
  emailAlerts?: boolean;
  loginAlerts?: boolean;
  transactionAlerts?: boolean;
  isDemo?: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface BankAccount {
  accountId: string;
  ownerUid: string;
  accountNumber: string;
  accountType: BankAccountType;
  currency: 'INR';
  balanceInPaise: number;
  status: BankAccountStatus;
  interestRateBps?: number;
  lastTxId?: string;
  accountLabel?: string;
  isDemo?: boolean;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface AccountDirectoryEntry {
  accountId: string;
  accountNumber: string;
  ownerUid: string;
  ownerDisplayName: string;
  accountType: BankAccountType;
  status: BankAccountStatus;
  createdAt: unknown;
}

export interface Transaction {
  transactionId: string;
  senderUid: string;
  receiverUid: string;
  sourceAccountId: string;
  destinationAccountId: string;
  sourceAccountNumber?: string;
  destinationAccountNumber?: string;
  counterpartyName?: string;
  amountInPaise: number;
  transactionType: TransactionType;
  category: TransactionCategory;
  description: string;
  status: TransactionStatus;
  referenceNumber: string;
  idempotencyKey?: string;
  flaggedSuspicious?: boolean;
  createdAt: unknown;
}

export interface Beneficiary {
  beneficiaryId: string;
  ownerUid: string;
  beneficiaryName: string;
  accountNumber: string;
  bankName: string;
  ifscCode: string;
  coolingOffUntil?: unknown;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface BankCard {
  cardId: string;
  ownerUid: string;
  linkedAccountId: string;
  cardholderName: string;
  maskedCardNumber: string;
  cardType: CardType;
  network: CardNetwork;
  expiryMonth: number;
  expiryYear: number;
  status: CardStatus;
  spendingLimitInPaise: number;
  spentThisMonthInPaise?: number;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface BillPayment {
  paymentId: string;
  ownerUid: string;
  sourceAccountId: string;
  category: BillCategory;
  billerName: string;
  consumerReference: string;
  amountInPaise: number;
  status: 'Successful' | 'Failed';
  receiptNumber: string;
  transactionId: string;
  createdAt: unknown;
}

export interface BankNotification {
  notificationId: string;
  ownerUid: string;
  type: NotificationType;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: unknown;
}

export interface Complaint {
  complaintId: string;
  ownerUid: string;
  ownerName: string;
  subject: string;
  category: ComplaintCategory;
  description: string;
  status: ComplaintStatus;
  adminNotes?: string;
  createdAt: unknown;
  updatedAt: unknown;
}

export interface AuditLog {
  logId: string;
  actorUid: string;
  actorEmail: string;
  action: string;
  resourceType: string;
  resourceId: string;
  details?: string;
  timestamp: unknown;
}

export interface LoginEvent {
  eventId: string;
  uid: string;
  email: string;
  status: 'Success' | 'Failed' | 'Locked';
  deviceLabel: string;
  timestamp: unknown;
}
