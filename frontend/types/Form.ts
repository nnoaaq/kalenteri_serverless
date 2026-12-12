import { WorkDay } from "./Day";

export type FormState = {
  success: boolean;
  message?: string;
  workDays?: WorkDay[];
};
