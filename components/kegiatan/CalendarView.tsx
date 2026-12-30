"use client";

import { useState } from "react";
import { SiteFooter, SiteHeader } from "@/components/site-chrome";
import { useCalendarEvents } from "@/src/hooks/use-calendar-events";

function toDateKey(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(
  dateKey: string,
  options: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "long",
    year: "numeric",
  },
) {
  return new Date(`${dateKey}T12:00:00`).toLocaleDateString("id-ID", options);
}

export default function CalendarPage() {
  const { events, loading, error: calendarError } = useCalendarEvents();
  const [selectedDate, setSelectedDate] = useState("2026-10-04");
  const [visibleMonth, setVisibleMonth] = useState(new Date(2026, 9, 1));

  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();
  const firstWeekday = (new Date(year, month, 1).getDay() + 6) % 7;
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const days = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];
  const selectedEvents = events.filter((event) => event.date === selectedDate);
  const today = toDateKey(new Date());

  const changeMonth = (amount: number) => {
    setVisibleMonth(new Date(year, month + amount, 1));
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-800">
      <SiteHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-10 sm:px-6 sm:py-14 lg:px-8">
        <div className="mb-8 flex flex-col gap-5 border-b border-slate-200 pb-7 sm:flex-row sm:items-end sm:justify-between">
          <div className="max-w-2xl">
            <p className="mb-2 text-[10px] font-bold uppercase text-indigo-700">
              Jadwal & agenda
            </p>
            <h1 className="text-3xl font-bold leading-tight text-slate-900 sm:text-4xl">
              Kalender Kegiatan
            </h1>
            <p className="mt-3 text-sm leading-6 text-slate-600">
              Pilih tanggal untuk melihat agenda BEM KM dan Ormawa.
            </p>
          </div>
        </div>

        {calendarError && (
          <p
            role="alert"
            className="mb-6 border border-amber-300 bg-amber-50 px-4 py-3 text-xs text-amber-900"
          >
            {calendarError}
          </p>
        )}

        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(300px,0.8fr)]">
          <section
            aria-label="Pilih tanggal kegiatan"
            className="border border-slate-200 bg-white p-4 sm:p-7"
          >
            <div className="mb-6 flex items-center justify-between gap-3">
              <h2 className="text-lg font-bold capitalize text-slate-900">
                {visibleMonth.toLocaleDateString("id-ID", {
                  month: "long",
                  year: "numeric",
                })}
              </h2>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => changeMonth(-1)}
                  aria-label="Bulan sebelumnya"
                  className="h-9 w-9 border border-slate-300 text-lg text-slate-700 hover:bg-slate-100"
                >
                  ‹
                </button>
                <button
                  type="button"
                  onClick={() => changeMonth(1)}
                  aria-label="Bulan berikutnya"
                  className="h-9 w-9 border border-slate-300 text-lg text-slate-700 hover:bg-slate-100"
                >
                  ›
                </button>
              </div>
            </div>

            <div className="mb-2 grid grid-cols-7 text-center text-[10px] font-bold uppercase text-slate-500 sm:text-xs">
              {["Sen", "Sel", "Rab", "Kam", "Jum", "Sab", "Min"].map((day) => (
                <span key={day} className="py-2">
                  {day}
                </span>
              ))}
            </div>
            <div className="grid grid-cols-7 gap-1.5 sm:gap-2">
              {days.map((day, index) => {
                if (!day)
                  return (
                    <div key={`blank-${index}`} className="aspect-square" />
                  );
                const dateKey = toDateKey(new Date(year, month, day));
                const hasEvent = events.some((event) => event.date === dateKey);
                const isSelected = selectedDate === dateKey;
                return (
                  <button
                    key={dateKey}
                    type="button"
                    aria-label={`${day} ${visibleMonth.toLocaleDateString("id-ID", { month: "long", year: "numeric" })}${hasEvent ? ", ada agenda" : ""}`}
                    aria-pressed={isSelected}
                    onClick={() => setSelectedDate(dateKey)}
                    className={`relative flex aspect-square min-h-10 flex-col items-center justify-center gap-1 border text-xs font-semibold transition sm:min-h-12 ${isSelected ? "border-blue-700 bg-blue-700 text-white" : dateKey === today ? "border-blue-500 bg-blue-50 text-blue-800" : "border-transparent bg-slate-50 text-slate-700 hover:border-slate-300 hover:bg-white"}`}
                  >
                    <span>{day}</span>
                    {hasEvent && (
                      <span
                        aria-hidden="true"
                        className={`h-1.5 w-1.5 rounded-full ${isSelected ? "bg-blue-100" : "bg-indigo-600"}`}
                      />
                    )}
                  </button>
                );
              })}
            </div>
            <div className="mt-5 flex items-center gap-2 border-t border-slate-100 pt-4 text-[10px] text-slate-500">
              <span className="h-2 w-2 rounded-full bg-indigo-600" /> Ada
              kegiatan
              <span className="ml-3 h-2 w-2 rounded-full bg-blue-500" /> Hari
              ini
            </div>
          </section>

          <aside className="space-y-5">
            <section className="border border-slate-200 bg-white p-5 sm:p-6">
              <div className="flex items-center justify-between gap-3 border-b border-slate-200 pb-4">
                <h2 className="text-sm font-bold text-slate-900">
                  Agenda tertera pada tanggal tersebut
                </h2>
                <time
                  dateTime={selectedDate}
                  className="text-[10px] font-bold text-blue-700"
                >
                  {formatDate(selectedDate, {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </time>
              </div>
              {loading ? (
                <p role="status" className="py-8 text-xs leading-5 text-slate-500">
                  Memuat agenda…
                </p>
              ) : calendarError ? null : selectedEvents.length ? (
                <div className="divide-y divide-slate-100">
                  {selectedEvents.map((event) => (
                    <article key={event.id} className="py-4 last:pb-0">
                      <p className="text-[10px] font-bold uppercase text-indigo-700">
                        {event.kategori}
                      </p>
                      <h3 className="mt-1 text-base font-bold leading-snug text-slate-900">
                        {event.title}
                      </h3>
                      <p className="mt-2 text-xs font-semibold text-slate-600">
                        {event.waktu}
                      </p>
                      <p className="mt-1 text-xs text-slate-600">{event.lokasi}</p>
                      {event.deskripsi && (
                        <p className="mt-2 text-xs leading-5 text-slate-600">
                          {event.deskripsi}
                        </p>
                      )}
                    </article>
                  ))}
                </div>
              ) : (
                <p className="py-8 text-xs leading-5 text-slate-500">
                  Belum ada agenda pada tanggal ini.
                </p>
              )}
            </section>
          </aside>
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
