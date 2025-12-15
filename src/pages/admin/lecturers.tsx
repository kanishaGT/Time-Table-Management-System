"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

interface Lecturer {
  teacher_id: string;
  created_at: string;
  name: string;
  email: string;
  phone: string;
  department: string;
}

export default function LecturersPage() {
  const [lecturers, setLecturers] = useState<Lecturer[]>([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);
  const [lecturerForm, setLecturerForm] = useState({
    name: "",
    email: "",
    phone: "",
    department: "",
  });

  useEffect(() => {
    fetchLecturers();
  }, []);

  // Fetch all lecturers
  async function fetchLecturers() {
    setLoading(true);
    const { data, error } = await supabase.from("teacher").select("*").order('created_at', { ascending: false });
    if (error) {
      console.error(error);
      setLecturers([]);
    } else {
      setLecturers(data as Lecturer[]);
    }
    setLoading(false);
  }

  // Add new lecturer
  async function addLecturer() {
    if (!lecturerForm.name || !lecturerForm.email) return;

    const { data, error } = await supabase
      .from("teacher")
      .insert([
        {
          name: lecturerForm.name,
          email: lecturerForm.email,
          phone: lecturerForm.phone,
          department: lecturerForm.department,
        },
      ])
      .select(); // ensures inserted row is returned

    if (error) {
      console.error("Insert Error:", error.message);
    } else {
      fetchLecturers();
      resetForm();
    }
  }

  // Start edit
  function startEdit(lecturer: Lecturer) {
    setEditId(lecturer.teacher_id);
    setLecturerForm({
      name: lecturer.name,
      email: lecturer.email,
      phone: lecturer.phone,
      department: lecturer.department,
    });
    setFormOpen(true);
  }

  // Save edit
  async function saveEdit() {
    if (!editId) return;

    const { error } = await supabase
      .from("teacher")
      .update(lecturerForm)
      .eq("teacher_id", editId);

    if (error) console.error(error.message);
    else {
      fetchLecturers();
      resetForm();
    }
  }

  // Delete lecturer
  async function deleteLecturer(id: string) {
    const { error } = await supabase.from("teacher").delete().eq("teacher_id", id);
    if (error) console.error(error.message);
    else fetchLecturers();
  }

  // Reset form
  function resetForm() {
    setEditId(null);
    setLecturerForm({ name: "", email: "", phone: "", department: "" });
    setFormOpen(false);
  }

  return (
    <div className="p-10 bg-gray-100 min-h-screen">
      <h1 className="text-4xl font-bold mb-6 text-gray-900">Manage Lecturers</h1>

      {/* Add Lecturer Button */}
      <button
        onClick={() => setFormOpen(true)}
        className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 font-semibold transition mb-6"
      >
        {editId ? "Edit Lecturer" : "Add Lecturer"}
      </button>

      {/* Lecturer Form */}
      {formOpen && (
        <div className="bg-white shadow-md rounded-xl p-6 mb-8">
          <h2 className="text-2xl font-semibold mb-4 text-gray-900">
            {editId ? "Edit Lecturer" : "Add New Lecturer"}
          </h2>

          <div className="flex flex-col space-y-4 mb-4">
            <input
              type="text"
              placeholder="Full Name"
              value={lecturerForm.name}
              onChange={(e) => setLecturerForm({ ...lecturerForm, name: e.target.value })}
              className="border px-4 py-2 rounded-lg text-gray-900"
            />
            <input
              type="email"
              placeholder="Email"
              value={lecturerForm.email}
              onChange={(e) => setLecturerForm({ ...lecturerForm, email: e.target.value })}
              className="border px-4 py-2 rounded-lg text-gray-900"
            />
            <input
              type="text"
              placeholder="Phone Number"
              value={lecturerForm.phone}
              onChange={(e) => setLecturerForm({ ...lecturerForm, phone: e.target.value })}
              className="border px-4 py-2 rounded-lg text-gray-900"
            />
            <select
    value={lecturerForm.department}
    onChange={(e) => setLecturerForm({ ...lecturerForm, department: e.target.value })}
    className="border px-4 py-2 rounded-lg text-gray-900"
  >
    <option value="">Select Department</option>
    <option value="Computer Science">Computer Science</option>
    <option value="Mathematics and Statistics">Mathematics and Statistics</option>
  </select>
          </div>

          <div>
            <button
              onClick={editId ? saveEdit : addLecturer}
              className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 font-semibold transition"
            >
              {editId ? "Save Changes" : "Add Lecturer"}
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

      {/* Lecturers Table */}
      {loading ? (
        <p className="text-gray-900">Loading...</p>
      ) : lecturers.length === 0 ? (
        <p className="text-gray-900">No lecturers found.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full bg-white shadow-md rounded-xl overflow-hidden">
            <thead className="bg-gray-100">
              <tr>
              
                <th className="py-3 px-6 text-left font-semibold text-gray-900">Full Name</th>
                <th className="py-3 px-6 text-left font-semibold text-gray-900">Email</th>
                <th className="py-3 px-6 text-left font-semibold text-gray-900">Phone</th>
                <th className="py-3 px-6 text-left font-semibold text-gray-900">Department</th>
                <th className="py-3 px-6 text-left font-semibold text-gray-900">Actions</th>
              </tr>
            </thead>
            <tbody>
              {lecturers.map((lecturer) => (
                <tr key={lecturer.teacher_id} className="border-b hover:bg-gray-50">
                  
                  <td className="py-3 px-6 text-gray-900">{lecturer.name}</td>
                  <td className="py-3 px-6 text-gray-900">{lecturer.email}</td>
                  <td className="py-3 px-6 text-gray-900">{lecturer.phone}</td>
                  <td className="py-3 px-6 text-gray-900">{lecturer.department}</td>
                  <td className="py-3 px-6 space-x-2">
                    <button
                      onClick={() => startEdit(lecturer)}
                      className="bg-blue-600 text-white px-4 py-1 rounded-lg hover:bg-blue-700 font-semibold transition"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => deleteLecturer(lecturer.teacher_id)}
                      className="bg-red-600 text-white px-4 py-1 rounded-lg hover:bg-red-700 font-semibold transition"
                    >
                      Delete
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
