"use server";

import { requireStudioOwner } from "@/lib/studio-owner";
import { toolsClient } from "@/lib/tools-data";
import crypto from "crypto";

const loanFields = "id,name,provider,total_amount,interest_rate,tenure_months,start_date,end_date,emi_amount,due_day_of_month,status";
const paymentFields = "id,loan_id,payment_date,amount,principal_amount,interest_amount,status";

export type FinanceLoan = {
  id: string;
  name: string;
  provider: string;
  total_amount: number;
  interest_rate: number;
  tenure_months: number;
  start_date: string;
  end_date: string;
  emi_amount: number;
  due_day_of_month: number;
  status: string;
};

export type FinanceLoanPayment = {
  id: string;
  loan_id: string;
  payment_date: string;
  amount: number;
  principal_amount: number | null;
  interest_amount: number | null;
  status: string;
};

export async function getActiveLoans() {
  const { client } = await loanClient();
  const { data, error } = await client.from("finance_loans").select(loanFields).eq("status", "active");
  if (error) throw new Error("Loan records could not be loaded.");
  return data as FinanceLoan[];
}

export async function getLoanPayments(loanId: string) {
  const { client } = await loanClient();
  const { data, error } = await client.from("finance_loan_payments").select(paymentFields).eq("loan_id", loanId).order("payment_date", { ascending: false });
  if (error) throw new Error("Loan payments could not be loaded.");
  return data as FinanceLoanPayment[];
}

export async function markLoanPaid(loanId: string, amount: number, date: string) {
  const { client, owner } = await loanClient();
  if (typeof loanId !== "string" || !Number.isFinite(amount) || amount <= 0 || !/^\d{4}-\d{2}-\d{2}$/.test(date))
    throw new Error("Invalid loan payment.");
  const { data, error: loanError } = await client.from("finance_loans").select("id").eq("id", loanId).maybeSingle();
  if (loanError || !data) throw new Error("Loan not found.");
  const paymentId = crypto.randomUUID();
  const { error } = await client.from("finance_loan_payments").insert({ id: paymentId, owner_id: owner, loan_id: loanId, payment_date: date, amount, status: "paid" });
  if (error) throw new Error("Loan payment could not be recorded.");
  return paymentId;
}

export async function getLoanById(loanId: string) {
  const { client } = await loanClient();
  const { data, error } = await client.from("finance_loans").select(loanFields).eq("id", loanId).maybeSingle();
  if (error) throw new Error("Loan details could not be loaded.");
  return data as FinanceLoan | null;
}

async function loanClient() {
  const session = await requireStudioOwner();
  return { client: toolsClient(session.token), owner: session.id };
}
