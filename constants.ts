const Admin = [
  {
    id: 1,
    menu: 'Overview',
  },
  {
    id: 2,
    menu: 'Management',
    subMenu: [
      {
        label: 'Audit Logs',
        path: 'audit_logs',
      },
      {
        label: 'User Management',
        path: 'user_management',
      },
      // {
      //   label: 'Sanctionwise Targets',
      //   path: 'sanctionwise_targets',
      // },
      // {
      //   label: 'Branchwise Targets',
      //   path: 'branchwise_targets',
      // },
      // {
      //   label: 'UsersIp',
      //   path: 'userIp_whitelist',
      // },
    ],
  },
  // {
  //   id: 3,
  //   menu: 'Service',
  //   subMenu: [
  //     {
  //       label: 'Active Services',
  //       path: 'active_services',
  //     },
  //     {
  //       label: 'Tickets',
  //       path: 'support_tickets',
  //     },
  //   ],
  // },
  {
    id: 4,
    menu: 'Leads',
    subMenu: [
     // { label: 'Create Lead', path: 'create_lead' },
      { label: 'All Leads', path: 'all_leads' },
      { label: 'Fresh Leads', path: 'fresh_leads' },
      // { label: 'Callback Leads', path: 'callback_leads' },
      { label: 'Interested', path: 'interested' },
      // { label: 'Not Interested', path: 'not_interested' },
      //  { label: 'Not Eligible', path: 'not_eligible' },
      // { label: 'No Answer', path: 'no_answer' },
      // { label: 'Incomplete Docs', path: 'incomplete_docs' },
      { label: 'Docs Recieved', path: 'docs_recieved' },
     // { label: 'Again No Loan', path: 'again_no_loan' },
     // { label: 'Reloan Approved', path: 'reloan_approved' },
      //{ label: 'Reloan', path: 'reloan' },
    ],
  },
  {
    id: 5,
    menu: 'AutoDecision',
    subMenu: [
      { label: 'Proceed To Bank', path: 'bre_leads' },
      { label: 'Approved WBS', path: 'bre_approved' },
    ],
  },
  // {
  //   id: 6,
  //   menu: 'AutoDisbursal',
  //   subMenu: [
  //     { label: 'Auto Approved', path: 'auto_approved' },
  //     { label: 'Auto Disbursal', path: 'auto_disbursal' },
  //   ],
  // },
  {
    id: 7,
    menu: 'KYC',
    subMenu: [
      //  { label: 'KYC Requests', path: 'video_kyc' },
      // { label: 'E-Sign Docs', path: 'esign_docs' },
      { label: 'Name Mismatch', path: 'name_mismatch' },
    ],
  },
  {
    id: 8,
    menu: 'Credit',
    subMenu: [
      {
        label: 'Approved',
        path: 'approved',
      },
      {
        label: 'Rejected',
        path: 'rejected',
      },
    ],
  },
  {
    id: 9,
    menu: 'Disbursal',
    subMenu: [
      {
        label: 'Bank Update',
        path: 'bank_update',
      },
      {
        label: 'Disbursed',
        path: 'disbursed',
      },
    ],
  },
  {
    id: 10,
    menu: 'Collection',
    subMenu: [
      {
        label: 'All Collections',
        path: 'all_collections',
      },
      // {
      //   label: 'Waiver Requests',
      //   path: 'waiver_requests',
      // },
      {
        label: 'Loan Overdue',
        path: 'payday_pending',
      },
      // {
      //   label: 'Part Payment',
      //   path: 'part_payment',
      // },
      {
        label: 'Closed',
        path: 'closed',
      },
      // {
      //   label: 'Settlement',
      //   path: 'settlement',
      // },
      // {
      //   label: 'Schedular Alert',
      //   path: 'messaging',
      // },
      // {
      //   label: 'Repay Reminder',
      //   path: 'repay_reminder',
      // },
      // {
      //   label: 'Payment Link',
      //   path: 'payment_link',
      // },
      // {
      //   label: 'Auto Nash Upload',
      //   path: 'auto_nash-upload',
      // },
    ],
  },
  {
    id: 11,
    menu: 'Reports',
    subMenu: [
      {
        label: 'Disbursed Data',
        path: 'disbursed_data',
      },
      {
        label: 'Collection Data',
        path: 'collection_data',
      },
      {
        label: 'CIBIL Data',
        path: 'cibil_data',
      },
      {
        label: 'Leads Details',
        path: 'leads_details',
      },
      {
        label: 'Collection Summary',
        path: 'collection_summary',
      },
      // {
      //   label: 'Loan Overdue Summary',
      //   path: 'loan_overdue_summary',
      // },
      {
        label: 'Utr Update Report',
        path: 'utr_update_report',
      },
      {
        label: 'Collection Over Due Report',
        path: 'collection_over_due_report',
      },
      {
        label: 'Disbursal Report',
        path: 'disbursal_report',
      },
      // {
      //   label: 'Collection and Disbursal Report',
      //   path: 'collection_and_disbursal_report',
      // },
    ],
  },
];

const Tele_Caller = [
  {
    id: 1,
    menu: 'Overview',
  },
  {
    id: 2,
    menu: 'Leads',
    subMenu: [
      { label: 'Create Lead', path: 'create_lead' },
      { label: 'All Leads', path: 'all_leads' },
      { label: 'Fresh Leads', path: 'fresh_leads' },
      // { label: 'Callback Leads', path: 'callback_leads' },
      { label: 'Interested', path: 'interested' },
      // { label: 'Not Interested', path: 'not_interested' },
      // { label: 'Not Eligible', path: 'not_eligible' },
      // { label: 'No Answer', path: 'no_answer' },
      { label: 'Incomplete Docs', path: 'incomplete_docs' },
      { label: 'Docs Recieved', path: 'docs_recieved' },
    ],
  },
  {
    id: 3,
    menu: 'Collection',
    subMenu: [
      {
        label: 'Payday Pending',
        path: 'payday_pending',
      },
      {
        label: 'Part Payment',
        path: 'part_payment',
      },
      {
        label: 'Closed',
        path: 'closed',
      },
      {
        label: 'Settlement',
        path: 'settlement',
      },
    ],
  },
];

const Credit_Manager = [
   {
    id: 1,
    menu: 'Overview',
  },
  {
    id: 2,
    menu: 'Leads',
    subMenu: [
      { label: 'All Leads', path: 'all_leads' },
      { label: 'Fresh Leads', path: 'fresh_leads' },
      { label: 'Interested', path: 'interested' },
      { label: 'Docs Recieved', path: 'docs_recieved' },
      { label: 'Again No Loan', path: 'again_no_loan' },
      { label: 'Reloan Approved', path: 'reloan_approved' },
      { label: 'Reloan', path: 'reloan' },
    ],
  },
  {
    id: 3,
    menu: 'AutoDecision',
    subMenu: [
      { label: 'Proceed To Bank', path: 'bre_leads' },
      { label: 'Approved WBS', path: 'bre_approved' },
    ],
  },
  {
    id: 4,
    menu: 'Credit',
    subMenu: [
      {
        label: 'Approved',
        path: 'approved',
      },
      {
        label: 'Rejected',
        path: 'rejected',
      },
    ],
  },
  {
    id: 5,
    menu: 'Disbursal',
    subMenu: [
      {
        label: 'Bank Update',
        path: 'bank_update',
      },
      {
        label: 'Disbursed',
        path: 'disbursed',
      },
    ],
  },
  {
    id: 6,
    menu: 'KYC',
    subMenu: [{ label: 'Name Mismatch', path: 'name_mismatch' }],
  },
  {
    id: 7,
    menu: 'Reports',
    subMenu: [
      {
        label: 'Disbursed Data',
        path: 'disbursed_data',
      },
      {
        label: 'Leads Details',
        path: 'leads_details',
      },
    ],
  },
   {
    id: 10,
    menu: 'Collection',
    subMenu: [
      // {
      //   label: 'All Collections',
      //   path: 'all_collections',
      // },
      // {
      //   label: 'Waiver Requests',
      //   path: 'waiver_requests',
      // },
      // {
      //   label: 'Loan Overdue',
      //   path: 'payday_pending',
      // },
      // {
      //   label: 'Part Payment',
      //   path: 'part_payment',
      // },
      {
        label: 'Closed',
        path: 'closed',
      },
      // {
      //   label: 'Settlement',
      //   path: 'settlement',
      // },
      // {
      //   label: 'Schedular Alert',
      //   path: 'messaging',
      // },
      // {
      //   label: 'Repay Reminder',
      //   path: 'repay_reminder',
      // },
      // {
      //   label: 'Payment Link',
      //   path: 'payment_link',
      // },
      // {
      //   label: 'Auto Nash Upload',
      //   path: 'auto_nash-upload',
      // },
    ],
  },
];

const Loan_Officer = [
  {
    id: 1,
    menu: 'Leads',
    subMenu: [
      { label: 'All Leads', path: 'all_leads' },
      { label: 'Interested', path: 'interested' },
      { label: 'Docs Recieved', path: 'docs_recieved' },
      { label: 'Again No Loan', path: 'again_no_loan' },
      { label: 'Reloan Approved', path: 'reloan_approved' },
      { label: 'Reloan', path: 'reloan' },
    ],
  },
  {
    id: 2,
    menu: 'AutoDecision',
    subMenu: [
      { label: 'Proceed To Bank', path: 'bre_leads' },
      { label: 'Approved WBS', path: 'bre_approved' },
    ],
  },
  {
    id: 3,
    menu: 'Credit',
    subMenu: [
      {
        label: 'Approved',
        path: 'approved',
      },
      {
        label: 'Rejected',
        path: 'rejected',
      },
    ],
  },
];

const Collection_Manager = [
  {
    id: 1,
    menu: 'Overview',
  },
  {
    id: 3,
    menu: 'Collection',
    subMenu: [
      {
        label: 'Payday Pending',
        path: 'payday_pending',
      },
      {
        label: 'Part Payment',
        path: 'part_payment',
      },
      {
        label: 'Closed',
        path: 'closed',
      },
      {
        label: 'Settlement',
        path: 'settlement',
      },
      // {
      //   label: 'Schedular Alert',
      //   path: 'messaging',
      // },
      {
        label: 'All Collections',
        path: 'all_collections',
      },
      // {
      //   label: 'Repay Reminder',
      //   path: 'repay_reminder',
      // },
      {
        label: 'Payment Link',
        path: 'payment_link',
      },
      // {
      //   label: 'Auto Nash Upload',
      //   path: 'auto_nash-upload',
      // },
    ],
  },
  {
    id: 11,
    menu: 'Reports',
    subMenu: [
      {
        label: 'Collection Over Due Report',
        path: 'collection_over_due_report',
      },
      {
        label: 'Disbursal Report',
        path: 'disbursal_report',
      },
      {
        label: 'Collection and Disbursal Report',
        path: 'collection_and_disbursal_report',
      },
    ],
  },
];

const Accounts = [
  {
    id: 1,
    menu: 'Overview',
  },
  {
    id: 2,
    menu: 'Disbursal',
    subMenu: [
      {
        label: 'Bank Update',
        path: 'bank_update',
      },
      {
        label: 'Disbursed',
        path: 'disbursed',
      },
    ],
  },
  {
    id: 3,
    menu: 'Collection',
    subMenu: [
      {
        label: 'Payday Pending',
        path: 'payday_pending',
      },
      {
        label: 'Part Payment',
        path: 'part_payment',
      },
      {
        label: 'Closed',
        path: 'closed',
      },
      {
        label: 'Settlement',
        path: 'settlement',
      },
      // {
      //   label: 'Schedular Alert',
      //   path: 'messaging',
      // },
    ],
  },
  {
    id: 4,
    menu: 'Reports',
    subMenu: [
      {
        label: 'Disbursed Data',
        path: 'disbursed_data',
      },
      {
        label: 'Collection Data',
        path: 'collection_data',
      },
      {
        label: 'Over Due Report',
        path: 'over_due_report',
      },
    ],
  },
];

const Service = [
  {
    id: 1,
    menu: 'Overview',
  },
  // {
  //   id: 2,
  //   menu: 'Service',
  //   subMenu: [
  //     {
  //       label: 'Tickets',
  //       path: 'support_tickets',
  //     },
  //   ],
  // },
  {
    id: 3,
    menu: 'Leads',
    subMenu: [
      { label: 'Create Lead', path: 'create_lead' },
      { label: 'All Leads', path: 'all_leads' },
      { label: 'Again No Loan', path: 'again_no_loan' },
      { label: 'Reloan Approved', path: 'reloan_approved' },
      { label: 'Reloan', path: 'reloan' },
    ],
  },
  {
    id: 4,
    menu: 'Disbursal',
    subMenu: [
      {
        label: 'Bank Update',
        path: 'bank_update',
      },
      {
        label: 'Disbursed',
        path: 'disbursed',
      },
    ],
  },
  {
    id: 5,
    menu: 'Collection',
    subMenu: [
      {
        label: 'Payday Pending',
        path: 'payday_pending',
      },
      {
        label: 'Part Payment',
        path: 'part_payment',
      },
      {
        label: 'Closed',
        path: 'closed',
      },
      {
        label: 'Settlement',
        path: 'settlement',
      },
      {
        label: 'Schedular Alert',
        path: 'messaging',
      },
    ],
  },
  {
    id: 6,
    menu: 'Reports',
    subMenu: [
      {
        label: 'Disbursed Data',
        path: 'disbursed_data',
      },
      {
        label: 'Collection Data',
        path: 'collection_data',
      },
      {
        label: 'CIBIL Data',
        path: 'cibil_data',
      },
      {
        label: 'Leads Details',
        path: 'leads_details',
      },
      {
        label: 'Collection Over Due Report',
        path: 'collection_over_due_report',
      },
      {
        label: 'Disbursal Report',
        path: 'disbursal_report',
      },
      {
        label: 'Collection and Disbursal Report',
        path: 'collection_and_disbursal_report',
      },
    ],
  },
];

const Disbursal_Officer = [
  {
    id: 1,
    menu: 'Overview',
  },
  {
    id: 2,
    menu: 'Leads',
    subMenu: [
      { label: 'Create Lead', path: 'create_lead' },
      { label: 'All Leads', path: 'all_leads' },
      //{ label: 'Callback Leads', path: 'callback_leads' },
      { label: 'Interested', path: 'interested' },
      // { label: 'Not Interested', path: 'not_interested' },
      // { label: 'Not Eligible', path: 'not_eligible' },
      // { label: 'No Answer', path: 'no_answer' },
      { label: 'Incomplete Docs', path: 'incomplete_docs' },
      { label: 'Docs Recieved', path: 'docs_recieved' },
    ],
  },
  {
    id: 3,
    menu: 'Credit',
    subMenu: [
      {
        label: 'Approved',
        path: 'approved',
      },
    ],
  },
  {
    id: 4,
    menu: 'AutoDisbursal',
    subMenu: [{ label: 'Auto Approved', path: 'auto_approved' }],
  },
  {
    id: 4,
    menu: 'Disbursal',
    subMenu: [
      {
        label: 'Bank Update',
        path: 'bank_update',
      },
      {
        label: 'Disbursed',
        path: 'disbursed',
      },
    ],
  },
  {
    id: 5,
    menu: 'Reports',
    subMenu: [
      {
        label: 'Utr Update Report',
        path: 'utr_update_report',
      },
    ],
  },
  {
    id: 6,
    menu: 'KYC',
    subMenu: [{ label: 'Name Mismatch', path: 'name_mismatch' }],
  },
];

const Read_only = [
  {
    id: 1,
    menu: 'Overview',
  },
  {
    id: 2,
    menu: 'Reports',
    subMenu: [
      {
        label: 'Leads Details',
        path: 'leads_details',
      },
    ],
  },
];

export const tabsByRole = {
  Admin,
  Tele_Caller,
  Credit_Manager,
  Loan_Officer,
  Collection_Manager,
  Accounts,
  Service,
  Disbursal_Officer,
  Read_only,
};

export const emptyUUID = 'ad928b08-6c79-4cc8-afc0-5a6d563b536b';
