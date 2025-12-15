"use client";

import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabaseClient";

export default function RoomsPage() {
  const [rooms, setRooms] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editId, setEditId] = useState<string | null>(null);

  const [form, setForm] = useState({
    name: "",
    capacity: 0,
    type: "",
  });

  // Fetch rooms on load
  useEffect(() => {
    fetchRooms();
  }, []);

  async function fetchRooms() {
    setLoading(true);

    const { data, error } = await supabase
      .from("room")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error) {
      setRooms(data || []);
    }
    setLoading(false);
  }

  function openAdd() {
    setEditId(null);
    setForm({ name: "", capacity: 0, type: "" });
    setFormOpen(true);
  }

  function startEdit(room: any) {
    setEditId(room.room_id);
    setForm({
      name: room.name,
      capacity: room.capacity,
      type: room.type,
    });
    setFormOpen(true);
  }

  async function saveRoom() {
    if (!form.name || !form.capacity || !form.type) {
      alert("Please fill all fields");
      return;
    }

    const payload = {
      name: form.name,
      capacity: form.capacity,
      type: form.type,
    };

    let error = null;

    if (editId) {
      const update = await supabase
        .from("room")
        .update(payload)
        .eq("room_id", editId);

      error = update.error;
    } else {
      const insert = await supabase.from("room").insert([payload]);
      error = insert.error;
    }

    if (error) {
      console.error(error);
      alert("Error saving room");
    } else {
      fetchRooms();
      closeForm();
    }
  }

  function closeForm() {
    setFormOpen(false);
    setEditId(null);
    setForm({ name: "", capacity: 0, type: "" });
  }

  async function deleteRoom(id: string) {
    if (!confirm("Delete this room?")) return;

    const { error } = await supabase.from("room").delete().eq("room_id", id);

    if (error) {
      console.error(error);
      alert("Failed to delete room");
    } else {
      fetchRooms();
    }
  }

  return (
    <div className="p-10 bg-gray-100 min-h-screen">
      <h1 className="text-4xl font-bold mb-6 text-gray-900">Manage Rooms</h1>

      {/* Add button */}
      <div className="mb-6">
        <button
          onClick={openAdd}
          className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 font-semibold transition"
        >
          Add Room
        </button>
      </div>

      {/* Add/Edit Form */}
      {formOpen && (
        <div className="bg-white shadow-md rounded-xl p-6 mb-8">
          <h2 className="text-2xl font-semibold mb-4 text-gray-900">
            {editId ? "Edit Room" : "Add New Room"}
          </h2>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <input
              type="text"
              placeholder="Room Name"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              className="border px-4 py-2 rounded-lg text-gray-900"
            />

            <input
              type="number"
              placeholder="Capacity"
              value={form.capacity}
              onChange={(e) =>
                setForm({ ...form, capacity: Number(e.target.value) })
              }
              className="border px-4 py-2 rounded-lg text-gray-900"
            />

            {/* Room Type */}
            <select
              value={form.type}
              onChange={(e) => setForm({ ...form, type: e.target.value })}
              className="border px-4 py-2 rounded-lg text-gray-900 md:col-span-2"
            >
              <option value="">Select Room Type</option>
              <option value="Lecture Hall">Lecture Hall</option>
              <option value="Lab">Lab</option>
            </select>
          </div>

          <div>
            <button
              onClick={saveRoom}
              className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 font-semibold transition"
            >
              {editId ? "Save Changes" : "Add Room"}
            </button>

            <button
              onClick={closeForm}
              className="ml-4 bg-gray-400 text-white px-6 py-2 rounded-lg hover:bg-gray-500 font-semibold transition"
            >
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Rooms Table */}
      {loading ? (
        <p className="text-gray-900">Loading...</p>
      ) : rooms.length === 0 ? (
        <p className="text-gray-900">No rooms found.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full bg-white shadow-md rounded-xl overflow-hidden">
            <thead className="bg-gray-100">
              <tr>
                <th className="py-3 px-6 text-left font-semibold text-gray-900">
                  Room Name
                </th>
                <th className="py-3 px-6 text-left font-semibold text-gray-900">
                  Capacity
                </th>
                <th className="py-3 px-6 text-left font-semibold text-gray-900">
                  Type
                </th>
                <th className="py-3 px-6 text-left font-semibold text-gray-900">
                  Actions
                </th>
              </tr>
            </thead>

            <tbody>
              {rooms.map((r) => (
                <tr key={r.room_id} className="border-b hover:bg-gray-50">
                  <td className="py-3 px-6 text-gray-900">{r.name}</td>
                  <td className="py-3 px-6 text-gray-900">{r.capacity}</td>
                  <td className="py-3 px-6 text-gray-900">{r.type}</td>

                  <td className="py-3 px-6 space-x-2">
                    <button
                      onClick={() => startEdit(r)}
                      className="bg-blue-600 text-white px-4 py-1 rounded-lg hover:bg-blue-700 font-semibold transition"
                    >
                      Edit
                    </button>

                    <button
                      onClick={() => deleteRoom(r.room_id)}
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
