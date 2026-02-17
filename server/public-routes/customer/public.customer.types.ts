export interface createCustomerType {
    phoneNo: string;
    dob: string; // Consider using a Date type if you parse the date
    pincode: string;
    city: string;
    employeeType: 'salaried'; // Restrict to 'salaried' as per your note
    monthlyIncome: number;
    incomeReceived: boolean;
    isChecked: boolean;
    utmSource?: string; // Optional
    user: string;
    clientId: string;
    gclid?: string; // Optional
}
