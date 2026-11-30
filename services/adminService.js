import Secretary from "../models/Secretary.js";
import Teacher from "../models/Teacher.js";
import Student from "../models/Student.js";
import Invoice from "../models/Invoice.js";
import ArchivedRecord from "../models/ArchivedRecord.js";

const EXPIRING_DAYS = 30;

export const getDashboardStats = async () => {
  const now = new Date();
  const soon = new Date(now.getTime() + EXPIRING_DAYS * 24 * 60 * 60 * 1000);
  const expiring = { status: "active", contractEndDate: { $gte: now, $lte: soon } };

  const [
    activeSecretaries,
    terminatedSecretaries,
    activeTeachers,
    terminatedTeachers,
    activeStudents,
    inactiveStudents,
    unpaidInvoices,
    partialInvoices,
    archivedRecords,
    secretariesExpiring,
    teachersExpiring,
  ] = await Promise.all([
    Secretary.countDocuments({ status: "active" }),
    Secretary.countDocuments({ status: "terminated" }),
    Teacher.countDocuments({ status: "active" }),
    Teacher.countDocuments({ status: "terminated" }),
    Student.countDocuments({ status: "active" }),
    Student.countDocuments({ status: { $ne: "active" } }),
    Invoice.countDocuments({ isDeleted: false, status: "unpaid" }),
    Invoice.countDocuments({ isDeleted: false, status: "partial" }),
    ArchivedRecord.countDocuments(),
    Secretary.countDocuments(expiring),
    Teacher.countDocuments(expiring),
  ]);

  return {
    secretaries: { active: activeSecretaries, terminated: terminatedSecretaries },
    teachers: { active: activeTeachers, terminated: terminatedTeachers },
    students: { active: activeStudents, inactive: inactiveStudents },
    invoices: { unpaid: unpaidInvoices, partial: partialInvoices },
    archivedRecords,
    contractsExpiringIn30Days: {
      secretaries: secretariesExpiring,
      teachers: teachersExpiring,
    },
  };
};