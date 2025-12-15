"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

interface Student {
  student_id: string;
  reg_id: string;
  name: string;
  email: string;
  phone: string;
  class_id: string;
}

interface Class {
  class_id: string;
  name: string;
  year: number;
  semester: number;
  is_active: boolean;
}

const levels = ["1S", "2S", "3S", "4S"];

export default function StudentsPage() {
  const [selectedLevel, setSelectedLevel] = useState("1S");
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [studentForm, setStudentForm] = useState({
    reg_id: "",
    name: "",
    email: "",
    phone: "",
  });
  const [activeClasses, setActiveClasses] = useState<Class[]>([]);
  const [csvPreview, setCSVPreview] = useState<
    { reg_id: string; name: string; email?: string; phone?: string; isDuplicate?: boolean }[]
  >([]);
  const [editingRegId, setEditingRegId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState({ name: "", email: "", phone: "" });

  // Fetch active semester classes
  useEffect(() => {
    fetchActiveClasses();
  }, []);

  // Fetch students when selectedLevel or activeClasses change
  useEffect(() => {
    fetchStudentsForLevel(selectedLevel);
  }, [selectedLevel, activeClasses]);

  async function fetchActiveClasses() {
    const { data, error } = await supabase
      .from("class")
      .select("*")
      .eq("is_active", true);

    if (error) {
      console.error(error);
      setActiveClasses([]);
    } else {
      setActiveClasses(data as Class[]);
    }
  }

  async function fetchStudentsForLevel(level: string) {
    setLoading(true);
    const year = parseInt(level[0]);
    const cls = activeClasses.find((c) => c.year === year);

    if (!cls) {
      setStudents([]);
      setLoading(false);
      return;
    }

    const { data, error } = await supabase
      .from("student")
      .select("*")
      .eq("class_id", cls.class_id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error(error);
      setStudents([]);
    } else {
      setStudents(data as Student[]);
    }
    setLoading(false);
  }

  // Add single student
  async function addStudent() {
    if (!studentForm.name || !studentForm.reg_id) return;

    const year = parseInt(selectedLevel[0]);
    const cls = activeClasses.find((c) => c.year === year);

    if (!cls) {
      alert("No active class found for this year.");
      return;
    }

    const { error } = await supabase.from("student").insert([
      {
        reg_id: studentForm.reg_id,
        name: studentForm.name,
        email: studentForm.email,
        phone: studentForm.phone,
        class_id: cls.class_id,
      },
    ]);

    if (error) console.error("Insert Error:", error);
    else {
      fetchStudentsForLevel(selectedLevel);
      resetForm();
    }
  }

  // Delete student
  async function deleteStudent(regId: string) {
    const { error } = await supabase
      .from("student")
      .delete()
      .eq("reg_id", regId);

    if (error) console.error(error);
    else fetchStudentsForLevel(selectedLevel);
  }

  // Edit student
  function startEditing(student: Student) {
    setEditingRegId(student.reg_id);
    setEditForm({
      name: student.name,
      email: student.email || "",
      phone: student.phone || "",
    });
  }

  async function saveEdit(regId: string) {
    const { error } = await supabase
      .from("student")
      .update({
        name: editForm.name,
        email: editForm.email,
        phone: editForm.phone,
      })
      .eq("reg_id", regId);

    if (error) console.error(error);
    else {
      fetchStudentsForLevel(selectedLevel);
      setEditingRegId(null);
    }
  }

  function cancelEdit() {
    setEditingRegId(null);
  }

  // Reset manual form
  function resetForm() {
    setFormOpen(false);
    setStudentForm({ reg_id: "", name: "", email: "", phone: "" });
  }

  // Handle CSV selection and detect duplicates
  async function handleCSV(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = async (ev) => {
      const text = ev.target?.result as string;
      const lines = text
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean);

      const rows = lines
        .map((line, idx) => {
          const [reg_id, name, email, phone] = line.split(",");
          if (idx === 0 && reg_id.toLowerCase().includes("reg")) return null; // skip header
          return {
            reg_id: reg_id?.trim() || "",
            name: name?.trim() || "",
            email: email?.trim(),
            phone: phone?.trim(),
          };
        })
        .filter(Boolean) as { reg_id: string; name: string; email?: string; phone?: string }[];

      // Fetch all existing students across all levels
      const { data: existingStudents } = await supabase
        .from("student")
        .select("reg_id");

      const existingIds = new Set(existingStudents?.map((s) => s.reg_id));

      // Detect duplicates in DB and within CSV itself
      const regCount: Record<string, number> = {};
      const previewWithStatus = rows.map((r) => {
        regCount[r.reg_id] = (regCount[r.reg_id] || 0) + 1;
        return {
          ...r,
          isDuplicate: existingIds.has(r.reg_id) || regCount[r.reg_id] > 1,
        };
      });

      setCSVPreview(previewWithStatus);
    };
    reader.readAsText(file);
  }

  // Remove duplicate row from preview
  function removeDuplicate(index: number) {
    setCSVPreview((prev) => prev.filter((_, i) => i !== index));
  }

  // Upload CSV after filtering duplicates
  async function uploadCSV() {
    if (csvPreview.length === 0) return;

    const year = parseInt(selectedLevel[0]);
    const cls = activeClasses.find((c) => c.year === year);
    if (!cls) {
      alert("No active class found for this year.");
      return;
    }

    const filtered = csvPreview.filter((r) => !r.isDuplicate);
    if (filtered.length === 0) return alert("No new students to add.");

    const { error } = await supabase.from("student").insert(
      filtered.map((r) => ({
        reg_id: r.reg_id,
        name: r.name,
        email: r.email,
        phone: r.phone,
        class_id: cls.class_id,
      }))
    );

    if (error) {
      console.error("CSV Upload Error:", error);
      alert("CSV upload failed. Check console.");
    } else {
      alert("CSV uploaded successfully!");
      setCSVPreview([]);
      fetchStudentsForLevel(selectedLevel);
    }
  }

  return (
    <div className="p-10 bg-gray-100 min-h-screen">
      <h1 className="text-4xl font-bold mb-6 text-gray-900">Manage Students</h1>

      {/* Level Tabs */}
      <div className="flex space-x-4 mb-4">
        {levels.map((lvl) => (
          <button
            key={lvl}
            onClick={() => csvPreview.length === 0 && !formOpen && setSelectedLevel(lvl)}
            disabled={csvPreview.length > 0 || formOpen}
            className={`px-5 py-2 rounded-lg font-semibold transition ${
              selectedLevel === lvl
                ? "bg-blue-600 text-white"
                : "bg-white text-gray-700 border border-gray-300 hover:bg-blue-100"
            } ${csvPreview.length > 0 || formOpen ? "opacity-50 cursor-not-allowed" : ""}`}
          >
            Level {lvl}
          </button>
        ))}
      </div>

      <p className="mb-4 font-semibold text-gray-900">
        Total Students in Level {selectedLevel}: {students.length}
      </p>

      {/* Add Student Button */}
      <button
        onClick={() => setFormOpen(true)}
        className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 font-semibold transition mb-6"
      >
        Add Student
      </button>

      {/* Add Student Form */}
      {formOpen && (
        <div className="bg-white shadow-md rounded-xl p-6 mb-8">
          <h2 className="text-2xl font-semibold mb-4 text-gray-900">Add New Student</h2>
          <div className="flex flex-col space-y-4 mb-4">
            <input
              type="text"
              placeholder="Registration ID"
              value={studentForm.reg_id}
              onChange={(e) =>
                setStudentForm({ ...studentForm, reg_id: e.target.value })
              }
              className="border px-4 py-2 rounded-lg text-gray-900"
            />
            <input
              type="text"
              placeholder="Full Name"
              value={studentForm.name}
              onChange={(e) => setStudentForm({ ...studentForm, name: e.target.value })}
              className="border px-4 py-2 rounded-lg text-gray-900"
            />
            <input
              type="email"
              placeholder="Email"
              value={studentForm.email}
              onChange={(e) => setStudentForm({ ...studentForm, email: e.target.value })}
              className="border px-4 py-2 rounded-lg text-gray-900"
            />
            <input
              type="text"
              placeholder="Phone Number"
              value={studentForm.phone}
              onChange={(e) => setStudentForm({ ...studentForm, phone: e.target.value })}
              className="border px-4 py-2 rounded-lg text-gray-900"
            />
          </div>
          <div>
            <button
              onClick={addStudent}
              className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 font-semibold transition"
            >
              Add Student
            </button>
            <button
              onClick={resetForm}
              className="ml-4 bg-gray-400 text-white px-6 py-2 rounded-lg hover:bg-gray-500 font-semibold transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* CSV Bulk Upload Section */}
      <div className="bg-white shadow-md rounded-xl p-6 mb-8">
        <h2 className="text-2xl font-semibold mb-4 text-gray-900">Bulk Upload via CSV</h2>
        <p className="text-gray-700 mb-2">
          CSV columns: <code>reg_id,name,email,phone</code>. Header optional.
        </p>

        <div className="flex items-center space-x-4 mb-4">
          <input
            type="file"
            accept=".csv,text/csv"
            onChange={handleCSV}
            className="border px-4 py-2 rounded-lg text-gray-900"
          />
          {csvPreview.length > 0 && (
            <button
              onClick={() => setCSVPreview([])}
              className="bg-gray-400 text-white px-4 py-2 rounded hover:bg-gray-500 font-semibold transition"
            >
              Cancel
            </button>
          )}
        </div>

        {csvPreview.length > 0 && (
          <p
            className={`mb-2 font-semibold ${
              csvPreview.some((r) => r.isDuplicate) ? "text-red-600" : "text-green-600"
            }`}
          >
            {csvPreview.some((r) => r.isDuplicate)
              ? `Conflict: ${csvPreview
                  .filter((r) => r.isDuplicate)
                  .map((r) => r.reg_id)
                  .join(", ")} already exist(s)`
              : "No conflicts detected"}
          </p>
        )}

        {csvPreview.length > 0 && (
          <div className="overflow-x-auto">
            <table className="min-w-full bg-gray-50 mb-4 border border-gray-200 rounded-lg overflow-hidden">
              <thead className="bg-gray-100">
                <tr>
                  <th className="px-3 py-2">Reg ID</th>
                  <th className="px-3 py-2">Name</th>
                  <th className="px-3 py-2">Email</th>
                  <th className="px-3 py-2">Phone</th>
                  <th className="px-3 py-2">Action</th>
                </tr>
              </thead>
              <tbody>
                {csvPreview.map((r, i) => (
                  <tr
                    key={i}
                    className={`border-b ${r.isDuplicate ? "bg-red-100" : "bg-white"} hover:bg-gray-50`}
                  >
                    <td className={`px-3 py-1 ${r.isDuplicate ? "text-red-700 font-semibold" : "text-gray-900"}`}>
                      {r.reg_id}
                    </td>
                    <td className={`px-3 py-1 ${r.isDuplicate ? "text-red-700" : "text-gray-900"}`}>{r.name}</td>
                    <td className={`px-3 py-1 ${r.isDuplicate ? "text-red-700" : "text-gray-900"}`}>{r.email}</td>
                    <td className={`px-3 py-1 ${r.isDuplicate ? "text-red-700" : "text-gray-900"}`}>{r.phone}</td>
                    <td className="px-3 py-1">
                      <button
                        onClick={() => removeDuplicate(i)}
                        className="bg-gray-500 text-white px-2 py-1 rounded hover:bg-gray-600"
                      >
                        ❌
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <button
              onClick={uploadCSV}
              className={`bg-green-600 text-white px-6 py-2 rounded-lg hover:bg-green-700 font-semibold transition ${
                csvPreview.every((r) => r.isDuplicate) ? "opacity-50 cursor-not-allowed" : ""
              }`}
              disabled={csvPreview.every((r) => r.isDuplicate)}
            >
              Upload CSV
            </button>
          </div>
        )}
      </div>

      {/* Students Table */}
      {loading ? (
        <p className="text-gray-900">Loading...</p>
      ) : students.length === 0 ? (
        <p className="text-gray-900">No students found in this level.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full bg-white shadow-md rounded-xl overflow-hidden">
            <thead className="bg-gray-100">
              <tr>
                <th className="py-3 px-6 text-left font-semibold text-gray-900">#</th>
                <th className="py-3 px-6 text-left font-semibold text-gray-900">Reg ID</th>
                <th className="py-3 px-6 text-left font-semibold text-gray-900">Name</th>
                <th className="py-3 px-6 text-left font-semibold text-gray-900">Email</th>
                <th className="py-3 px-6 text-left font-semibold text-gray-900">Phone</th>
                <th className="py-3 px-6 text-left font-semibold text-gray-900">Class</th>
                <th className="py-3 px-6 text-left font-semibold text-gray-900">Actions</th>
              </tr>
            </thead>
            <tbody>
              {students.map((student, idx) => {
                const cls = activeClasses.find((c) => c.class_id === student.class_id);
                return (
                  <tr key={student.reg_id} className="border-b hover:bg-gray-50">
                    <td className="py-3 px-6 text-gray-900">{idx + 1}</td>

                    <td className="py-3 px-6 text-gray-900">{student.reg_id}</td>

                    {/* Editable Fields */}
                    {editingRegId === student.reg_id ? (
                      <>
                        <td className="py-3 px-6">
                          <input
                            type="text"
                            value={editForm.name}
                            onChange={(e) => setEditForm({ ...editForm, name: e.target.value })}
                            className="border px-2 py-1 rounded w-full"
                          />
                        </td>
                        <td className="py-3 px-6">
                          <input
                            type="email"
                            value={editForm.email}
                            onChange={(e) => setEditForm({ ...editForm, email: e.target.value })}
                            className="border px-2 py-1 rounded w-full"
                          />
                        </td>
                        <td className="py-3 px-6">
                          <input
                            type="text"
                            value={editForm.phone}
                            onChange={(e) => setEditForm({ ...editForm, phone: e.target.value })}
                            className="border px-2 py-1 rounded w-full"
                          />
                        </td>
                      </>
                    ) : (
                      <>
                        <td className="py-3 px-6 text-gray-900">{student.name}</td>
                        <td className="py-3 px-6 text-gray-900">{student.email}</td>
                        <td className="py-3 px-6 text-gray-900">{student.phone}</td>
                      </>
                    )}

                    <td className="py-3 px-6 text-gray-900">{cls?.name || "N/A"}</td>

                    <td className="py-3 px-6 space-x-2">
                      {editingRegId === student.reg_id ? (
                        <>
                          <button
                            onClick={() => saveEdit(student.reg_id)}
                            className="bg-green-600 text-white px-4 py-1 rounded-lg hover:bg-green-700 font-semibold transition"
                          >
                            Save
                          </button>
                          <button
                            onClick={cancelEdit}
                            className="bg-gray-400 text-white px-4 py-1 rounded-lg hover:bg-gray-500 font-semibold transition"
                          >
                            Cancel
                          </button>
                        </>
                      ) : (
                        <>
                          <button
                            onClick={() => startEditing(student)}
                            className="bg-yellow-500 text-white px-4 py-1 rounded-lg hover:bg-yellow-600 font-semibold transition"
                          >
                            Edit
                          </button>
                          <button
                            onClick={() => deleteStudent(student.reg_id)}
                            className="bg-red-600 text-white px-4 py-1 rounded-lg hover:bg-red-700 font-semibold transition"
                          >
                            Delete
                          </button>
                        </>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
