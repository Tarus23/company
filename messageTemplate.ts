type LoanMessage = {
  type: string; // e.g., 'approved', 'disbursed', 'reapply', 'closed'
  template?: string; // WhatsApp template name (for template messages)
  message?: string; // Plain text message (for session messages)
};

export enum messageType {
  LOAN_CLOSURE = 'loan_closure',
  INTERESTING = 'interesting',
  RELOAN_M1 = 'reloan_m1',
  RELOAN_M2 = 'reloan_m2',
  APPROVED_M1 = 'approved_m1',
  APPROVED_M2 = 'approved_m2',
  WELCOME = 'welcome',
}

