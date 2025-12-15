"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

interface CountData {
  students: number;
  teachers: number;
  classes: number;
  courses: number;
  rooms: number;
}

interface Class {
  class_id: string;
  year: number;
  semester: number;
  is_active: boolean;
  name: string;
}

interface Student {
  student_id: string;
  class_id: string;
  name: string;
  reg_id: string;
}

export default function AdminDashboard() {
  const [counts, setCounts] = useState<CountData>({
    students: 0,
    teachers: 0,
    classes: 0,
    courses: 0,
    rooms: 0,
  });

  const [open, setOpen] = useState(true); // sidebar control
  const [activeSem, setActiveSem] = useState<number | null>(null);
  const [allClasses, setAllClasses] = useState<Class[]>([]);
  const [students, setStudents] = useState<Student[]>([]);

  // Fetch counts
  async function fetchCount(table: string): Promise<number> {
    const { count } = await supabase
      .from(table)
      .select("*", { count: "exact", head: true });
    return count || 0;
  }

  // Load initial data
  useEffect(() => {
    async function loadData() {
      // Fetch classes first
      const { data: classData } = await supabase.from("class").select("*");
      if (classData) setAllClasses(classData);

      // Fetch students
      const { data: studentData } = await supabase.from("student").select("*");
      if (studentData) setStudents(studentData);

      // Determine active semester
      const active = classData?.find(c => c.is_active);
      if (active) setActiveSem(active.semester);

      // Compute student count excluding passouts (Year 5, Sem 1)
      const studentCount = studentData?.filter(student => {
        const studentClass = classData?.find(c => c.class_id === student.class_id);
        if (!studentClass) return false;
        return !(studentClass.year === 5 && studentClass.semester === 1);
      }).length || 0;

      // Fetch other counts
      const teachersCount = await fetchCount("teacher");
      const classesCount = await fetchCount("class");
      const coursesCount = await fetchCount("course");
      const roomsCount = await fetchCount("room");

      // Set all counts
      setCounts({
        students: studentCount,
        teachers: teachersCount,
        classes: classesCount,
        courses: coursesCount,
        rooms: roomsCount,
      });
    }

    loadData();
  }, []);

  // Map: `${year}-${semester}` → class_id
  function getClassMap(): Map<string, string> {
    return new Map(allClasses.map(c => [`${c.year}-${c.semester}`, c.class_id]));
  }

  // Change active semester (only 1 → 2) with class_id update
  async function changeSemester() {
    if (activeSem === 1) {
      const classMap = getClassMap();

      // 1. Activate sem 2 classes
      const { error: activateError } = await supabase
        .from("class")
        .update({ is_active: true })
        .eq("semester", 2);
      if (activateError) return alert("Failed to set semester 2 active");

      // 2. Deactivate sem 1 classes
      const { error: deactivateError } = await supabase
        .from("class")
        .update({ is_active: false })
        .eq("semester", 1);
      if (deactivateError) return alert("Failed to deactivate semester 1");

      // 3. Update students' class_id from sem 1 → sem 2
      await Promise.all(
        students.map(async (student) => {
          const oldClass = allClasses.find(c => c.class_id === student.class_id);
          if (!oldClass) return;

          // Only update students currently in semester 1
          if (oldClass.semester !== 1) return;

          const key = `${oldClass.year}-2`;
          const newClassId = classMap.get(key);
          if (!newClassId) {
            console.warn(`Class not found for Year ${oldClass.year} Semester 2`);
            return;
          }

          const { error } = await supabase
            .from("student")
            .update({ class_id: newClassId })
            .eq("student_id", student.student_id);

          if (error) console.error(`Failed to update student ${student.student_id}`, error);
        })
      );

      setActiveSem(2);
      alert("Semester changed to 2 and students moved!");
    } else {
      alert("Cannot move semester backward!");
    }
  }

  // Level up students (only when active sem = 2)
  async function levelUpStudents() {
    if (activeSem !== 2) return;

    const classMap = getClassMap();

    await Promise.all(
      students.map(async student => {
        const oldClass = allClasses.find(c => c.class_id === student.class_id);
        if (!oldClass) return;

        // Determine next class
        let newYear = oldClass.year + 1;
        let newSem = 1;

        // Handle graduation / passout
        const key = `${newYear}-${newSem}`;
        const newClassId = classMap.get(key) || classMap.get("5-1"); // fallback to Year5-Sem1

        if (!newClassId) return;

        const { error } = await supabase
          .from("student")
          .update({ class_id: newClassId })
          .eq("student_id", student.student_id);

        if (error) console.error(`Failed to update student ${student.student_id}`, error);
      })
    );

    // After leveling up, reset active semester to 1
    const { error: activateError } = await supabase
      .from("class")
      .update({ is_active: true })
      .eq("semester", 1);
    if (activateError) console.error("Failed to set semester 1 active");

    const { error: deactivateError } = await supabase
      .from("class")
      .update({ is_active: false })
      .eq("semester", 2);
    if (deactivateError) console.error("Failed to deactivate semester 2");

    setActiveSem(1);
    alert("Students leveled up! Semester reset to 1.");
  }

  return (
    <div className="flex min-h-screen bg-gray-100">
      {/* SIDEBAR */}
      <div
        className={`bg-white shadow-xl border-r transition-all duration-300
        ${open ? "w-64" : "w-0 overflow-hidden"} fixed lg:static z-20`}
      >
        <div className="p-6 flex justify-between items-center border-b">
          <button
            onClick={() => setOpen(false)}
            className="lg:hidden bg-red-500 text-white px-2 py-1 rounded"
          >
            ✕
          </button>
        </div>

        <nav className="p-6 space-y-5">
          <Link href="/admin/dashboard" className="block text-[17px] font-medium text-gray-700 hover:text-blue-600 tracking-wide">
            Index
          </Link>
          <Link href="/admin/students" className="block text-[17px] font-medium text-gray-700 hover:text-blue-600 tracking-wide">
            Manage Students
          </Link>
          <Link href="/admin/lecturers" className="block text-[17px] font-medium text-gray-700 hover:text-blue-600 tracking-wide">
            Manage Lecturers
          </Link>
          <Link href="/admin/rooms" className="block text-[17px] font-medium text-gray-700 hover:text-blue-600 tracking-wide">
            Manage Rooms
          </Link>
          <Link href="/admin/courses" className="block text-[17px] font-medium text-gray-700 hover:text-blue-600 tracking-wide">
            Manage Courses
          </Link>
          <Link href="/admin/timetable" className="block text-[17px] font-medium text-gray-700 hover:text-blue-600 tracking-wide">
            Timetable
          </Link>
        </nav>
      </div>

      {/* MAIN CONTENT */}
      <div className="flex-1 ml-0 lg:ml-24 p-10">
        {!open && (
          <button
            className="mb-6 bg-blue-600 text-white px-4 py-2 rounded-lg"
            onClick={() => setOpen(true)}
          >
            <span className="inline-block mr-2 text-xl">☰</span> Menu
          </button>
        )}

        <h1 className="text-4xl font-bold mb-10 tracking-wide text-gray-800">
          Admin Dashboard
        </h1>

        {/* Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-10">
          <Card title="Students" value={counts.students} />
          <Card title="Teachers" value={counts.teachers} />
          <Card title="Classes" value={counts.classes} />
          <Card title="Courses" value={counts.courses} />
          <Card title="Rooms" value={counts.rooms} />
        </div>

        {/* Semester Controls */}
        <div className="mt-14 p-6 bg-white shadow-md rounded-xl border w-full max-w-lg">
          <h2 className="text-2xl font-semibold text-gray-700 mb-4">Active Semester Control</h2>
          <p className="text-gray-600 mb-4">
            Current Active Semester: <span className="font-bold text-blue-700 ml-2">{activeSem}</span>
          </p>
          <div className="flex flex-col sm:flex-row gap-4">
            {activeSem === 1 && (
              <button
                className="bg-blue-600 text-white px-4 py-2 rounded-lg"
                onClick={changeSemester}
              >
                Move to Semester 2
              </button>
            )}

            {activeSem === 2 && (
              <button
                className="bg-green-600 text-white px-4 py-2 rounded-lg"
                onClick={levelUpStudents}
              >
                Level Up Students
              </button>
            )}
          </div>
        </div>

        {/* Timetable Button */}
        <div className="mt-12">
          <Link href="/admin/timetable">
            <button className="bg-blue-600 text-white px-8 py-4 rounded-lg text-lg font-semibold">
              Manage Timetable
            </button>
          </Link>
        </div>
      </div>
    </div>
  );
}

/* CARD COMPONENT */
interface CardProps {
  title: string;
  value: number;
}

function Card({ title, value }: CardProps) {
  return (
    <div className="bg-white shadow-md rounded-2xl p-8 text-center border hover:shadow-xl transition-all">
      <h2 className="text-xl font-semibold text-gray-700 mb-3 tracking-wide">{title}</h2>
      <p className="text-5xl font-extrabold text-blue-700">{value}</p>
    </div>
  );
}
