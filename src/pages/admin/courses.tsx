"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

interface Teacher {
  teacher_id: string;
  name: string;
  email?: string;
  phone?: string;
  department?: string;
}

interface ClassRow {
  class_id: string;
  name: string;
  year: number;
  semester: number;
  is_active: boolean;
}

interface CourseRow {
  course_id: string;
  course_code: string;
  name: string;
  type: string;
  hours_per_week: number;
  class_id: string;
  teacher_id: string;
  teacher?: { name: string };
  class?: { name: string; year: number; semester: number };
}

const levels = ["1S", "2S", "3S", "4S"];

export default function CoursesPage() {
  const [selectedLevel, setSelectedLevel] = useState("1S");
  const [selectedSemester, setSelectedSemester] = useState<number>(1);

  const [courses, setCourses] = useState<CourseRow[]>([]);
  const [teachers, setTeachers] = useState<Teacher[]>([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);

  const [form, setForm] = useState({
    course_code: "",
    name: "",
    type: "",
    hours_per_week: 2,
    teacher_id: "",
  });

  // load teachers once
  useEffect(() => {
    fetchTeachers();
  }, []);

  // load courses whenever level or semester changes
  useEffect(() => {
    fetchCoursesForLevelAndSemester(selectedLevel, selectedSemester);
  }, [selectedLevel, selectedSemester]);

  // -------------------------
  // Fetch teachers
  // -------------------------
  async function fetchTeachers() {
    const { data, error } = await supabase
      .from("teacher")
      .select("*")
      .order("name", { ascending: true });

    if (error) {
      console.error("fetchTeachers error:", error);
      setTeachers([]);
    } else {
      setTeachers(data as Teacher[]);
    }
  }

  // -------------------------
  // Fetch courses for selected level & semester
  // -------------------------
  async function fetchCoursesForLevelAndSemester(level: string, semester: number) {
    setLoading(true);
    const year = parseInt(level[0]); // "1S" -> 1

    // find class for this year & semester
    const { data: cls, error: clsErr } = await supabase
      .from("class")
      .select("*")
      .eq("year", year)
      .eq("semester", semester)
      .limit(1)
      .single();

    if (clsErr) {
      // no class found -> no courses
      setCourses([]);
      setLoading(false);
      return;
    }

    // fetch courses for that class and join teacher & class
    const { data, error } = await supabase
      .from("course")
      .select("*, teacher:teacher_id(name), class:class_id(name, year, semester)")
      .eq("class_id", cls.class_id)
      .order("created_at", { ascending: false });

    if (error) {
      console.error("fetchCourses error:", error);
      setCourses([]);
    } else {
      setCourses(data as CourseRow[]);
    }

    setLoading(false);
  }

  // -------------------------
  // Add new course
  // -------------------------
  async function addCourse() {
    if (!form.course_code || !form.name || !form.teacher_id) {
      alert("Please fill required fields: code, name, teacher.");
      return;
    }

    // get class_id for currently selected level & semester
    const year = parseInt(selectedLevel[0]);
    const { data: cls, error: clsErr } = await supabase
      .from("class")
      .select("*")
      .eq("year", year)
      .eq("semester", selectedSemester)
      .limit(1)
      .single();

    if (clsErr || !cls) {
      alert("No class found for selected level & semester.");
      return;
    }

    const payload = {
      course_code: form.course_code,
      name: form.name,
      type: form.type,
      hours_per_week: form.hours_per_week,
      class_id: cls.class_id,
      teacher_id: form.teacher_id,
    };

    const { error } = await supabase.from("course").insert([payload]);

    if (error) {
      console.error("Insert Error:", error);
      alert("Failed to add course. Check console for details.");
    } else {
      fetchCoursesForLevelAndSemester(selectedLevel, selectedSemester);
      resetForm();
    }
  }

  // -------------------------
  // Start edit
  // -------------------------
  function startEdit(c: CourseRow) {
    setEditId(c.course_id || null);
    setForm({
      course_code: c.course_code,
      name: c.name,
      type: c.type,
      hours_per_week: Number(c.hours_per_week) || 2,
      teacher_id: c.teacher_id,
    });
    setFormOpen(true);
  }

  // -------------------------
  // Save edit
  // -------------------------
  async function saveEdit() {
    if (!editId) return;

    // resolve class_id for current page selection (we keep course with same class as view)
    const year = parseInt(selectedLevel[0]);
    const { data: cls, error: clsErr } = await supabase
      .from("class")
      .select("*")
      .eq("year", year)
      .eq("semester", selectedSemester)
      .limit(1)
      .single();

    if (clsErr || !cls) {
      alert("No class found for selected level & semester.");
      return;
    }

    const updates: any = {
      course_code: form.course_code,
      name: form.name,
      type: form.type,
      hours_per_week: form.hours_per_week,
      class_id: cls.class_id,
      teacher_id: form.teacher_id,
    };

    const { error } = await supabase.from("course").update(updates).eq("course_id", editId);

    if (error) {
      console.error("Update error:", error);
      alert("Failed to save changes.");
    } else {
      fetchCoursesForLevelAndSemester(selectedLevel, selectedSemester);
      resetForm();
    }
  }

  // -------------------------
  // Delete
  // -------------------------
  async function deleteCourse(id: string) {
    if (!confirm("Delete this course?")) return;
    const { error } = await supabase.from("course").delete().eq("course_id", id);
    if (error) {
      console.error("Delete error:", error);
      alert("Failed to delete.");
    } else {
      fetchCoursesForLevelAndSemester(selectedLevel, selectedSemester);
    }
  }

  // -------------------------
  // Reset form
  // -------------------------
  function resetForm() {
    setEditId(null);
    setForm({
      course_code: "",
      name: "",
      type: "",
      hours_per_week: 2,
      teacher_id: "",
    });
    setFormOpen(false);
  }

  // open add form with defaults
  function openAddForm() {
    setEditId(null);
    setForm({
      course_code: "",
      name: "",
      type: "",
      hours_per_week: 2,
      teacher_id: "",
    });
    setFormOpen(true);
  }

  return (
    <div className="p-10 bg-gray-100 min-h-screen">
      <h1 className="text-4xl font-bold mb-6 text-gray-900">Manage Courses</h1>

      {/* Level Tabs */}
      <div className="flex flex-wrap items-center gap-4 mb-6">
        {levels.map((lvl) => (
          <button
            key={lvl}
            onClick={() => {
              setSelectedLevel(lvl);
            }}
            className={`px-5 py-2 rounded-lg font-semibold transition ${
              selectedLevel === lvl
                ? "bg-blue-600 text-white"
                : "bg-white text-gray-700 border border-gray-300 hover:bg-blue-100"
            }`}
          >
            Level {lvl}
          </button>
        ))}

        {/* Semester Selector */}
        <div className="ml-4 flex items-center space-x-2">
          <span className="text-gray-700 font-medium">Semester</span>
          <select
            value={selectedSemester}
            onChange={(e) => setSelectedSemester(Number(e.target.value))}
            className="border px-3 py-2 rounded-lg"
          >
            <option value={1}>1</option>
            <option value={2}>2</option>
          </select>
        </div>
      </div>

      {/* Add Course Button */}
      <div className="mb-6">
        <button
          onClick={openAddForm}
          className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 font-semibold transition"
        >
          {editId ? "Edit Course" : "Add Course"}
        </button>
      </div>

      {/* Add/Edit Form */}
      {formOpen && (
        <div className="bg-white shadow-md rounded-xl p-6 mb-8">
          <h2 className="text-2xl font-semibold mb-4 text-gray-900">
            {editId ? "Edit Course" : "Add New Course"}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <input
              type="text"
              placeholder="Course Code"
              value={form.course_code}
              onChange={(e) => setForm({ ...form, course_code: e.target.value })}
              className="border px-4 py-2 rounded-lg text-gray-900"
            />

            <input
              type="text"
              placeholder="Course Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="border px-4 py-2 rounded-lg text-gray-900"
            />

            <input
              type="text"
              placeholder="Type (Theory / Practical)"
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              className="border px-4 py-2 rounded-lg text-gray-900"
            />

            <input
              type="number"
              placeholder="Hours per week"
              value={form.hours_per_week}
              onChange={(e) => setForm({ ...form, hours_per_week: Number(e.target.value) })}
              className="border px-4 py-2 rounded-lg text-gray-900"
              min={0}
            />

            {/* Teacher dropdown (span 2 columns) */}
            <select
              value={form.teacher_id}
              onChange={(e) => setForm({ ...form, teacher_id: e.target.value })}
              className="border px-4 py-2 rounded-lg text-gray-900 md:col-span-2"
            >
              <option value="">Select Teacher</option>
              {teachers.map((t) => (
                <option key={t.teacher_id} value={t.teacher_id}>
                  {t.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <button
              onClick={editId ? saveEdit : addCourse}
              className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 font-semibold transition"
            >
              {editId ? "Save Changes" : "Add Course"}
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

      {/* Courses Table */}
      {loading ? (
        <p className="text-gray-900">Loading...</p>
      ) : courses.length === 0 ? (
        <p className="text-gray-900">No courses found for this level and semester.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full bg-white shadow-md rounded-xl overflow-hidden">
            <thead className="bg-gray-100">
              <tr>
                <th className="py-3 px-6 text-left font-semibold text-gray-900">Course Code</th>
                <th className="py-3 px-6 text-left font-semibold text-gray-900">Name</th>
                <th className="py-3 px-6 text-left font-semibold text-gray-900">Type</th>
                <th className="py-3 px-6 text-left font-semibold text-gray-900">Hours/week</th>
                <th className="py-3 px-6 text-left font-semibold text-gray-900">Teacher</th>
                <th className="py-3 px-6 text-left font-semibold text-gray-900">Class (Y / S)</th>
                <th className="py-3 px-6 text-left font-semibold text-gray-900">Actions</th>
              </tr>
            </thead>

            <tbody>
              {courses.map((c) => (
                <tr key={c.course_id} className="border-b hover:bg-gray-50">
                  <td className="py-3 px-6 text-gray-900">{c.course_code}</td>
                  <td className="py-3 px-6 text-gray-900">{c.name}</td>
                  <td className="py-3 px-6 text-gray-900">{c.type}</td>
                  <td className="py-3 px-6 text-gray-900">{c.hours_per_week}</td>
                  <td className="py-3 px-6 text-gray-900">{c.teacher?.name || "N/A"}</td>
                  <td className="py-3 px-6 text-gray-900">
                    {c.class ? `${c.class.year} / Sem ${c.class.semester}` : "N/A"}
                  </td>
                  <td className="py-3 px-6 space-x-2">
                    <button
                      onClick={() => startEdit(c)}
                      className="bg-blue-600 text-white px-4 py-1 rounded-lg hover:bg-blue-700 font-semibold transition"
                    >
                      Edit
                    </button>
                    <button
                      onClick={() => deleteCourse(c.course_id)}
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
