import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { BookingPaymentPanel } from "@/components/booking-payment-panel";
import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import { PageHeader } from "@/components/page-header";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { bookingsApi, cleanersApi, financeSettingsApi, paymentsApi, servicesApi, usersApi, type ApiUser, type Booking, type Cleaner, type Payment, type PropertyType, type Service } from "@/lib/api";
import { useAuth } from "@/lib/auth";
import { LocationPicker, type LocationPickerValue } from "@/components/location-picker";
import { ExternalLink, MapPin } from "lucide-react";

export const Route = createFileRoute("/_dash/bookings")({ component: BookingsPage });
const statuses = [
  "pending",
  "awaiting_payment",
  "payment_verified",
  "awaiting_assignment",
  "assigned",
  "cleaner_en_route",
  "in_progress",
  "completed",
  "payout_pending",
  "payout_paid",
  "payment_failed",
  "cancelled",
  "refund_requested",
  "refunded",
  "no_show",
];
const emptyBookingForm = {
  scheduled_for: "",
  address_line: "",
  city: "",
  latitude: "",
  longitude: "",
  special_instructions: "",
  additional_notes: "",
  recurrence_end_date: "",
  session_days: "",
};
const titleCase = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
const bookingStatusTone = (status: string) => {
  if (["cancelled", "payment_failed", "no_show", "refunded"].includes(status)) return "border-red-200 bg-red-100 text-red-700 dark:border-red-800 dark:bg-red-950/60 dark:text-red-300";
  if (["payment_verified", "awaiting_assignment", "completed", "payout_paid"].includes(status)) return "border-emerald-200 bg-emerald-100 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300";
  if (["pending", "awaiting_payment", "refund_requested", "payout_pending"].includes(status)) return "border-amber-200 bg-amber-100 text-amber-800 dark:border-amber-800 dark:bg-amber-950/60 dark:text-amber-300";
  if (["assigned", "cleaner_en_route", "in_progress"].includes(status)) return "border-blue-200 bg-blue-100 text-blue-700 dark:border-blue-800 dark:bg-blue-950/60 dark:text-blue-300";
  return "border-slate-200 bg-slate-100 text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300";
};
const formatBookingDate = (value: string) => {
  const date = new Date(value);
  const parts = new Intl.DateTimeFormat("en-US", { day: "2-digit", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true }).formatToParts(date);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((item) => item.type === type)?.value ?? "";
  return `${part("day")} ${part("month")}, ${part("year")} ${part("hour")}:${part("minute")}${part("dayPeriod").toUpperCase()}`;
};
function BookingsPage() {
  const { can } = useAuth();
  const [bookings, setBookings] = useState<Booking[]>([]);
  const [status, setStatus] = useState("all");
  const [search, setSearch] = useState("");
  const [city, setCity] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(25);
  const [hasNextPage, setHasNextPage] = useState(false);
  const [selected, setSelected] = useState<Booking | null>(null);
  const [initialPayment, setInitialPayment] = useState<{ phone: string; start: boolean } | null>(null);
  const [mapOpen, setMapOpen] = useState(false);
  const [transitions, setTransitions] = useState<Array<{ status: string; action_label: string }>>([]);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [focused, setFocused] = useState<{ mode: "active" | "upcoming" | "none"; booking: Booking | null; message: string } | null>(null);
  const load = async (nextPage = page) => {
    if (startDate && endDate && startDate > endDate) {
      setError("Start date cannot be after end date.");
      return;
    }
    setLoading(true);
    try {
      setError(null);
      const result = await bookingsApi.list({
          status: status === "all" ? undefined : status,
          search: search || undefined,
          city: city || undefined,
          start_date: startDate || undefined,
          end_date: endDate || undefined,
          limit: pageSize + 1,
          offset: (nextPage - 1) * pageSize,
        });
      setBookings(result.slice(0, pageSize));
      setHasNextPage(result.length > pageSize);
      setPage(nextPage);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load bookings.");
    } finally {
      setLoading(false);
    }
  };
  useEffect(() => { void load(1); }, [pageSize]);
  const mutate = async (work: () => Promise<Booking>) => {
    try {
      const updated = await work();
      setSelected(updated);
      void load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to update booking.");
    }
  };
  const open = async (booking: Booking, payment?: { phone: string; start: boolean }) => { try { const [full, controls] = await Promise.all([bookingsApi.get(booking.id), can("bookings.update") ? bookingsApi.statusTransitions(booking.id) : Promise.resolve(null)]); setInitialPayment(payment ?? null); setSelected(full); setTransitions(controls?.allowed_transitions ?? []); } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to load booking details."); } };
  const loadFocusedSession = async () => { try { setFocused(await bookingsApi.focusedSession()); } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to load the focused session."); } };
  return (
    <div className="space-y-6">
      <PageHeader
        title="Bookings"
        description="Search, inspect, assign and manage live booking status."
        actions={
          <div className="flex gap-2">
            {can("bookings.create") && <Button type="button" className="bg-blue-700 text-white hover:bg-blue-800" onClick={() => { setSelected(null); setCreating(true); }}>Create booking</Button>}
            {can("bookings.read") && <Button className="bg-violet-700 text-white hover:bg-violet-800" onClick={() => void loadFocusedSession()}>Focused session</Button>}
            {(can("reports.read") || can("analytics.read")) && <Button className="bg-emerald-700 text-white hover:bg-emerald-800" onClick={() => setReportOpen(true)}>Package performance</Button>}
            <Button className="bg-slate-600 text-white hover:bg-slate-700" onClick={() => void load()}>Refresh</Button>
          </div>
        }
      />
      {error && <p className="text-sm text-destructive">{error}</p>}
      <Card className="p-4">
        <div className="mb-4 flex flex-wrap gap-3">
          <Input
            className="max-w-sm"
            placeholder="Search bookings, customers, or services"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Input
            className="w-44"
            placeholder="City"
            value={city}
            onChange={(e) => setCity(e.target.value)}
          />
          <Select value={status} onValueChange={setStatus}>
            <SelectTrigger className="w-52">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All statuses</SelectItem>
              {statuses.map((item) => (
                <SelectItem key={item} value={item}>
                  {item.replaceAll("_", " ")}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Input aria-label="Booking start date" className="w-40" type="date" value={startDate} max={endDate || undefined} onChange={(event) => setStartDate(event.target.value)} />
          <Input aria-label="Booking end date" className="w-40" type="date" value={endDate} min={startDate || undefined} onChange={(event) => setEndDate(event.target.value)} />
          <Button onClick={() => void load(1)}>Apply filters</Button>
          <Button variant="ghost" onClick={() => { setStatus("all"); setSearch(""); setCity(""); setStartDate(""); setEndDate(""); }}>Reset</Button>
        </div>
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead className="w-14">#</TableHead>
              <TableHead>Service</TableHead>
              <TableHead>Cleaner</TableHead>
              <TableHead>Scheduled</TableHead>
              <TableHead>Status</TableHead>
              <TableHead className="text-right">Amount</TableHead>
              <TableHead className="text-right">Actions</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {bookings.map((booking, index) => (
              <TableRow key={booking.id}>
                <TableCell className="font-mono text-xs text-muted-foreground">
                  {String((page - 1) * pageSize + index + 1).padStart(2, "0")}
                </TableCell>
                <TableCell>
                  <p className="font-medium">{booking.service_name}</p>
                  <p className="text-xs text-muted-foreground">
                    {booking.package_name || "No package"} · {booking.city || "—"}
                  </p>
                </TableCell>
                <TableCell>{booking.team_assignments?.length ? booking.team_assignments.map((item) => item.cleaner.full_name).join(", ") : booking.cleaner?.full_name || "Unassigned"}</TableCell>
                <TableCell>{formatBookingDate(booking.scheduled_for)}</TableCell>
                <TableCell>
                  <Badge
                    variant={
                      booking.status === "completed"
                        ? "success"
                        : booking.status === "cancelled" || booking.status === "payment_failed"
                          ? "destructive"
                          : "secondary"
                    }
                  >
                    {titleCase(booking.status)}
                  </Badge>
                </TableCell>
                <TableCell className="text-right">
                  {booking.currency} {Number(booking.quoted_price).toLocaleString()}
                </TableCell>
                <TableCell className="text-right">
                  <div className="flex justify-end gap-2">
                    {can("bookings.assign") && !booking.cleaner && booking.assignment_status === "awaiting_assignment" && booking.status === "awaiting_assignment" && <Button size="sm" className="bg-emerald-700 text-white hover:bg-emerald-800" onClick={() => void open(booking)}>Assign cleaner</Button>}
                    <Button
                      size="sm"
                      className="bg-blue-950 text-white hover:bg-blue-900"
                      onClick={() => void open(booking)}
                    >
                      View details
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            ))}
            {!bookings.length && (
              <TableRow>
                <TableCell colSpan={7} className="h-24 text-center text-muted-foreground">
                  {loading ? "Loading bookings…" : error ? "Unable to load bookings." : "No bookings found."}
                </TableCell>
              </TableRow>
            )}
          </TableBody>
        </Table>
        {bookings.length > 0 && <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t pt-4 text-sm"><p className="text-muted-foreground">Showing {((page - 1) * pageSize) + 1}-{((page - 1) * pageSize) + bookings.length}</p><div className="flex items-center gap-2"><Select value={String(pageSize)} onValueChange={(value) => setPageSize(Number(value))}><SelectTrigger className="w-28"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="10">10 per page</SelectItem><SelectItem value="25">25 per page</SelectItem><SelectItem value="50">50 per page</SelectItem></SelectContent></Select><Button size="sm" variant="outline" disabled={page === 1} onClick={() => void load(page - 1)}>Previous</Button><span className="text-muted-foreground">Page {page}</span><Button size="sm" variant="outline" disabled={!hasNextPage} onClick={() => void load(page + 1)}>Next</Button></div></div>}
      </Card>
      <Dialog open={Boolean(selected)} onOpenChange={(open) => !open && setSelected(null)}>
        <DialogContent className="h-[85vh] max-h-[90vh] min-h-0 w-[calc(100%-2rem)] max-w-5xl grid-rows-[auto_minmax(0,1fr)] overflow-hidden rounded-2xl border-border/70 bg-background p-6 shadow-2xl">
          <DialogHeader className="space-y-1 border-b border-border/70 pb-4 pr-8">
            <DialogTitle className="text-xl font-semibold tracking-tight">Booking overview</DialogTitle>
            <p className="text-sm text-muted-foreground">Review service, payment, and booking activity.</p>
          </DialogHeader>
          {selected && (
            <Tabs key={selected.id} defaultValue="details" className="flex w-full min-h-0 flex-1 flex-col">
              <TabsList className="grid h-11 w-full grid-cols-2 rounded-xl bg-slate-100 p-1 dark:bg-slate-900">
                <TabsTrigger value="details" className="rounded-lg text-muted-foreground data-[state=active]:bg-blue-600 data-[state=active]:text-white data-[state=active]:shadow-sm">Booking Details</TabsTrigger>
                <TabsTrigger value="history" className="rounded-lg text-muted-foreground data-[state=active]:bg-blue-600 data-[state=active]:text-white data-[state=active]:shadow-sm">Booking History</TabsTrigger>
              </TabsList>
              <TabsContent value="details" forceMount className="min-h-0 flex-1 space-y-5 overflow-y-auto py-4 pr-1 data-[state=inactive]:hidden">
                <div className="space-y-5">
                  <section className="relative overflow-hidden rounded-2xl border border-blue-100 bg-gradient-to-br from-slate-50 via-blue-50 to-sky-100 p-5 text-slate-900 shadow-sm dark:border-slate-700 dark:from-slate-900 dark:via-blue-950/70 dark:to-slate-900 dark:text-white">
                    <div className="pointer-events-none absolute -right-10 -top-16 h-48 w-48 rounded-full bg-blue-200/60 blur-3xl dark:bg-blue-400/10" />
                    <div className="relative flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold uppercase tracking-[0.18em] text-blue-700 dark:text-blue-300">Booking · {selected.invoice_number || selected.id.slice(0, 8).toUpperCase()}</p>
                        <h2 className="mt-2 text-2xl font-semibold tracking-tight">{selected.service_name}</h2>
                        <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{selected.package_name || "Service booking"} · {selected.recurring_plan ? `Visit ${selected.session_number ?? 1}` : "One-time service"}</p>
                      </div>
                      <Badge className={`px-3 py-1.5 font-semibold capitalize shadow-none ${bookingStatusTone(selected.status)}`}>{titleCase(selected.status)}</Badge>
                    </div>
                    <div className="relative mt-5 grid gap-4 border-t border-slate-300/70 pt-4 sm:grid-cols-3 dark:border-white/15">
                      <div><p className="text-xs font-medium text-slate-500 dark:text-slate-400">Booking total</p><p className="mt-1 text-lg font-semibold text-slate-900 dark:text-white">{selected.currency} {Number(selected.quoted_price).toLocaleString()}</p></div>
                      <div><p className="text-xs font-medium text-slate-500 dark:text-slate-400">Scheduled for</p><p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-100">{new Date(selected.scheduled_for).toLocaleString()}</p></div>
                      <div><p className="text-xs font-medium text-slate-500 dark:text-slate-400">Assigned cleaner</p><p className="mt-1 text-sm font-medium text-slate-800 dark:text-slate-100">{selected.cleaner?.full_name || "Awaiting assignment"}</p></div>
                    </div>
                  </section>

                  <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(360px,0.88fr)]">
                    <div className="space-y-4">
                      <AssignmentPanel booking={selected} can={can} onBookingChanged={(next) => { setSelected(next); void load(); }} />
                      <section className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
                        <div className="mb-4"><h3 className="font-semibold tracking-tight">Service details</h3><p className="text-sm text-muted-foreground">What the customer requested</p></div>
                        <div className="grid gap-3 sm:grid-cols-2">
                          <div className="rounded-xl bg-muted/45 p-3"><p className="text-xs font-medium text-muted-foreground">Property</p><p className="mt-1 font-medium">{selected.property_type?.name ?? selected.property_size?.replaceAll("_", " ") ?? "—"}</p>{selected.property_details && Object.keys(selected.property_details).length > 0 && <p className="mt-1 text-xs leading-relaxed text-muted-foreground">{Object.entries(selected.property_details).map(([key, value]) => `${key.replaceAll("_", " ")}: ${String(value)}`).join(" · ")}</p>}</div>
                          <button type="button" onClick={() => setMapOpen(true)} className="group rounded-xl bg-muted/45 p-3 text-left transition-colors hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 dark:hover:bg-blue-950/40">
                            <p className="flex items-center gap-1.5 text-xs font-medium text-muted-foreground group-hover:text-blue-700 dark:group-hover:text-blue-300"><MapPin className="size-3.5" />Address · View map</p>
                            <p className="mt-1 font-medium group-hover:text-blue-700 dark:group-hover:text-blue-300">{[selected.address_line, selected.city].filter(Boolean).join(", ") || "Address unavailable"}</p>
                          </button>
                          <div className="rounded-xl bg-muted/45 p-3"><p className="text-xs font-medium text-muted-foreground">Cleaner team</p><p className="mt-1 font-medium">{selected.team_assignments?.map((item) => item.cleaner.full_name).join(", ") || selected.cleaner?.full_name || "Not assigned"}</p><p className="mt-1 text-xs text-muted-foreground">{selected.team_assignments?.length ? selected.team_assignments.map((item) => `${item.cleaner.full_name}: ${selected.currency} ${Number(item.payout_amount).toLocaleString()}`).join(" · ") : selected.cleaner?.phone || "Assignment pending"}</p></div>
                          <div className="rounded-xl bg-muted/45 p-3"><p className="text-xs font-medium text-muted-foreground">Session</p><p className="mt-1 font-medium">{selected.recurring_plan ? `Cycle ${selected.cycle_number ?? 1} · Visit ${selected.session_number ?? 1}` : "One-time booking"}</p><p className="mt-1 text-xs text-muted-foreground">{selected.assigned_at ? `Assigned ${new Date(selected.assigned_at).toLocaleString()}` : "Not assigned yet"}</p></div>
                        </div>
                        {(selected.special_instructions || selected.additional_notes || selected.additional_services?.length) && <div className="mt-3 rounded-xl border border-dashed p-3"><p className="text-xs font-medium text-muted-foreground">Customer notes</p>{selected.special_instructions && <p className="mt-1 text-sm">{selected.special_instructions}</p>}{selected.additional_notes && <p className="mt-1 text-sm text-muted-foreground">{selected.additional_notes}</p>}{selected.additional_services?.length ? <p className="mt-2 text-xs text-muted-foreground">Add-ons: {selected.additional_services.map((service) => `${service.name_snapshot ?? service.name ?? "Service"} × ${service.quantity ?? 1}: ${service.currency ?? selected.currency} ${Number(service.total_price ?? service.amount ?? 0).toLocaleString()}`).join(" · ")}</p> : null}</div>}
                      </section>
                      <section className="rounded-2xl border border-border/70 bg-card p-4 shadow-sm">
                        <h3 className="font-semibold tracking-tight">Booking actions</h3>
                        <div className="mt-3 flex flex-wrap gap-2">
                          {can("bookings.update") && transitions.map((transition) => <Button key={transition.status} size="sm" onClick={() => mutate(() => bookingsApi.changeStatus(selected.id, transition.status))}>{transition.action_label}</Button>)}
                          {can("bookings.update") && <Button size="sm" variant="outline" onClick={() => { const scheduled_for = window.prompt("New scheduled time (ISO 8601)", selected.scheduled_for); if (scheduled_for) mutate(() => bookingsApi.reschedule(selected.id, scheduled_for)); }}>Reschedule</Button>}
                          {can("bookings.update") && !["cancelled", "refunded", "completed", "payout_pending", "payout_paid", "no_show"].includes(selected.status) && <Button size="sm" variant="destructive" onClick={() => { const reason = window.prompt("Cancellation reason"); if (reason) mutate(() => bookingsApi.cancel(selected.id, reason)); }}>Cancel booking</Button>}
                          {!can("bookings.update") && <p className="text-sm text-muted-foreground">No booking actions are available for your account.</p>}
                        </div>
                      </section>
                    </div>
                    <div className="space-y-4">
                      <BookingPaymentPanel key={selected.id} booking={selected} can={can} initialPhone={initialPayment?.phone} autoStart={initialPayment?.start ?? false} onBookingChanged={(next) => { setSelected(next); void load(); }} />
                    </div>
                  </div>
                </div>
                            </TabsContent>
              <TabsContent value="history" className="min-h-0 flex-1 space-y-4 overflow-y-auto py-4 pr-1">
                <div className="mb-1"><h2 className="text-lg font-semibold tracking-tight">Booking history</h2><p className="text-sm text-muted-foreground">Status changes and notes recorded for this booking.</p></div>
                {selected.status_events.length ? <ol className="relative ml-2 border-l border-border/80">{[...selected.status_events].sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()).map((event, index) => <li key={`${event.created_at}-${index}`} className="relative pb-5 pl-6 last:pb-0"><span className={`absolute -left-[7px] top-1.5 h-3.5 w-3.5 rounded-full border-2 border-background ${index === 0 ? "bg-blue-600 ring-4 ring-blue-100 dark:ring-blue-950" : "bg-muted-foreground/40"}`} /><article className="rounded-xl border border-border/70 bg-card p-4 shadow-sm"><div className="flex flex-wrap items-center justify-between gap-2"><p className="font-semibold capitalize">{(event.to_status ?? event.status ?? "Updated").replaceAll("_", " ")}</p><time className="text-xs text-muted-foreground">{new Date(event.created_at).toLocaleString()}</time></div>{event.from_status && <p className="mt-1 text-xs text-muted-foreground">Moved from {event.from_status.replaceAll("_", " ")}</p>}{event.note && <p className="mt-3 text-sm leading-relaxed">{event.note}</p>}</article></li>)}</ol> : <div className="rounded-2xl border border-dashed p-10 text-center"><p className="font-medium">No activity yet</p><p className="mt-1 text-sm text-muted-foreground">Booking updates will appear here.</p></div>}
              </TabsContent>
            </Tabs>
          )}
          {selected && <Dialog open={mapOpen} onOpenChange={setMapOpen}>
            <DialogContent className="w-[calc(100%-2rem)] max-w-4xl overflow-hidden rounded-2xl p-0 shadow-2xl">
              <div className="border-b px-6 pb-4 pt-6 pr-12">
                <DialogHeader>
                  <DialogTitle className="flex items-center gap-2 text-lg"><MapPin className="size-5 text-blue-600" />Booking location</DialogTitle>
                  <p className="text-sm text-muted-foreground">{[selected.address_line, selected.city].filter(Boolean).join(", ")}</p>
                </DialogHeader>
              </div>
              {selected.latitude != null && selected.longitude != null && Number.isFinite(Number(selected.latitude)) && Number.isFinite(Number(selected.longitude)) ? <>
                <iframe title={`Map showing booking location at ${selected.address_line || "customer address"}`} className="h-[min(62vh,560px)] w-full border-0" loading="lazy" referrerPolicy="no-referrer-when-downgrade" src={`https://www.openstreetmap.org/export/embed.html?bbox=${Number(selected.longitude)-0.008}%2C${Number(selected.latitude)-0.006}%2C${Number(selected.longitude)+0.008}%2C${Number(selected.latitude)+0.006}&layer=mapnik&marker=${selected.latitude}%2C${selected.longitude}`} />
                <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-muted/20 px-6 py-4"><p className="text-xs text-muted-foreground">Map pin uses the booking’s saved coordinates.</p><a className="inline-flex h-9 items-center justify-center gap-2 rounded-md bg-blue-600 px-4 text-sm font-medium text-white transition-colors hover:bg-blue-700 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2" href={`https://www.google.com/maps/search/?api=1&query=${selected.latitude},${selected.longitude}`} target="_blank" rel="noreferrer">Open directions <ExternalLink className="size-4" /></a></div>
              </> : <div className="p-8 text-center text-sm text-muted-foreground">Coordinates are not available for this booking.</div>}
            </DialogContent>
          </Dialog>}
        </DialogContent>
      </Dialog>
      <Dialog open={Boolean(focused)} onOpenChange={(open) => !open && setFocused(null)}><DialogContent className="max-w-lg"><DialogHeader><DialogTitle>Focused session</DialogTitle></DialogHeader>{focused && <div className="space-y-3 text-sm">{focused.booking ? <><Badge variant={focused.mode === "active" ? "success" : "secondary"}>{focused.mode === "active" ? "In progress" : "Up next"}</Badge><div className="rounded-md border p-4"><p className="font-medium">{focused.booking.service_name} · {focused.booking.package_name ?? "No package"}</p><p className="mt-1 text-muted-foreground">{new Date(focused.booking.scheduled_for).toLocaleString()}</p><p className="mt-1 text-muted-foreground">{focused.booking.cleaner?.full_name ?? "Cleaner not assigned"}</p><p className="mt-1 text-muted-foreground">{[focused.booking.address_line, focused.booking.city].filter(Boolean).join(", ") || "Address unavailable"}</p></div><Button onClick={() => { setFocused(null); void open(focused.booking!); }}>Open booking</Button></> : <p className="text-muted-foreground">{focused.message}</p>}</div>}</DialogContent></Dialog>
      {(can("reports.read") || can("analytics.read")) && <PackagePerformanceDialog open={reportOpen} onOpenChange={setReportOpen} />}
      <CreateBookingDialog open={creating} onOpenChange={setCreating} onCreated={(booking, phone) => { setCreating(false); void load(1); void open(booking, { phone, start: true }); }} />
    </div>
  );
}

function PackagePerformanceDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const today = new Date();
  const initialEnd = today.toISOString().slice(0, 10);
  const initialStart = new Date(today.getFullYear(), today.getMonth(), 1).toISOString().slice(0, 10);
  const [services, setServices] = useState<Service[]>([]);
  const [startDate, setStartDate] = useState(initialStart);
  const [endDate, setEndDate] = useState(initialEnd);
  const [serviceId, setServiceId] = useState("all");
  const [packageId, setPackageId] = useState("all");
  const [report, setReport] = useState<Record<string, unknown> | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const selectedService = services.find((service) => service.id === serviceId);
  useEffect(() => { if (open) void servicesApi.list().then(setServices).catch((cause) => setError(cause instanceof Error ? cause.message : "Unable to load services.")); }, [open]);
  const loadReport = async () => {
    if (!startDate || !endDate || startDate > endDate) { setError("Choose a valid report period."); return; }
    setLoading(true); try { setError(null); setReport(await bookingsApi.packageSummary({ start_date: startDate, end_date: endDate, ...(serviceId !== "all" ? { service_type_id: serviceId } : {}), ...(packageId !== "all" ? { service_package_id: packageId } : {}) })); } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to load package performance."); } finally { setLoading(false); }
  };
  const packageRows = (report?.packages ?? report?.items ?? report?.package_summaries ?? []) as Array<Record<string, unknown>>;
  return <Dialog open={open} onOpenChange={onOpenChange}><DialogContent className="max-h-[90vh] max-w-5xl overflow-y-auto"><DialogHeader><DialogTitle>Package performance</DialogTitle></DialogHeader><div className="space-y-4"><p className="text-sm text-muted-foreground">Compare booking volume, recurring sessions, and quoted value by package. Amounts remain separated by currency.</p><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><Field label="Start date"><Input type="date" value={startDate} max={endDate} onChange={(event) => setStartDate(event.target.value)} /></Field><Field label="End date"><Input type="date" value={endDate} min={startDate} onChange={(event) => setEndDate(event.target.value)} /></Field><Field label="Service"><Select value={serviceId} onValueChange={(value) => { setServiceId(value); setPackageId("all"); }}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All services</SelectItem>{services.map((service) => <SelectItem key={service.id} value={service.id}>{service.name}</SelectItem>)}</SelectContent></Select></Field><Field label="Package"><Select value={packageId} onValueChange={setPackageId}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All packages</SelectItem>{selectedService?.packages.map((item) => <SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select></Field></div><Button onClick={() => void loadReport()} disabled={loading}>{loading ? "Loading…" : "Run report"}</Button>{error && <p className="text-sm text-destructive">{error}</p>}{report && <div className="space-y-4"><div className="grid gap-3 sm:grid-cols-3"><ReportMetric label="Total bookings" value={report.total_bookings} /><ReportMetric label="Recurring bookings" value={report.recurring_bookings ?? report.total_recurring_bookings} /><ReportMetric label="Period" value={`${String(report.start_date ?? startDate)} to ${String(report.end_date ?? endDate)}`} /></div>{Object.entries((report.quoted_value_by_currency ?? {}) as Record<string, unknown>).length > 0 && <div className="rounded-md border p-3 text-sm"><p className="font-medium">Quoted value</p><div className="mt-2 flex flex-wrap gap-3">{Object.entries(report.quoted_value_by_currency as Record<string, unknown>).map(([currency, value]) => <Badge key={currency} variant="secondary">{currency} {Number(value).toLocaleString()}</Badge>)}</div></div>}<PackageCharts rows={packageRows} /><div className="overflow-x-auto rounded-md border"><Table><TableHeader><TableRow><TableHead>Package</TableHead><TableHead>Pricing</TableHead><TableHead className="text-right">Bookings</TableHead><TableHead className="text-right">Recurring</TableHead><TableHead className="text-right">Quoted value</TableHead></TableRow></TableHeader><TableBody>{packageRows.map((item, index) => <TableRow key={String(item.service_package_id ?? item.package_id ?? index)}><TableCell><p className="font-medium">{String(item.package_name ?? item.name ?? "Package")}</p><p className="text-xs text-muted-foreground">{String(item.service_name ?? "")}</p></TableCell><TableCell>{String(item.pricing_model ?? "—").replaceAll("_", " ")} · {String(item.billing_cycle ?? "—").replaceAll("_", " ")}</TableCell><TableCell className="text-right">{Number(item.booking_count ?? item.total_bookings ?? 0).toLocaleString()}</TableCell><TableCell className="text-right">{Number(item.recurring_booking_count ?? item.recurring_bookings ?? 0).toLocaleString()}</TableCell><TableCell className="text-right">{String(item.currency ?? "")} {Number(item.quoted_value ?? item.total_quoted_value ?? 0).toLocaleString()}</TableCell></TableRow>)}{!packageRows.length && <TableRow><TableCell colSpan={5} className="h-20 text-center text-muted-foreground">No package activity matches this period.</TableCell></TableRow>}</TableBody></Table></div></div>}</div></DialogContent></Dialog>;
}

function PackageCharts({ rows }: { rows: Array<Record<string, unknown>> }) {
  const data = rows.slice(0, 10).map((item) => ({ name: String(item.package_name ?? item.name ?? "Package"), bookings: Number(item.booking_count ?? item.total_bookings ?? 0), recurring: Number(item.recurring_booking_count ?? item.recurring_bookings ?? 0) }));
  if (!data.length) return null;
  return <div className="rounded-lg border bg-muted/20 p-4"><div className="mb-4"><h3 className="font-medium">Booking demand by package</h3><p className="text-xs text-muted-foreground">The ten packages with the highest quoted value in the selected period.</p></div><div className="h-72"><ResponsiveContainer width="100%" height="100%"><BarChart data={data} margin={{ top: 8, right: 12, left: -20, bottom: 8 }}><CartesianGrid strokeDasharray="3 3" vertical={false} /><XAxis dataKey="name" tick={{ fontSize: 11 }} interval={0} angle={-18} textAnchor="end" height={60} /><YAxis allowDecimals={false} tick={{ fontSize: 11 }} /><Tooltip cursor={{ fill: "hsl(var(--muted))" }} /><Legend /><Bar dataKey="bookings" name="All bookings" fill="#2563eb" radius={[4, 4, 0, 0]} /><Bar dataKey="recurring" name="Recurring" fill="#8b5cf6" radius={[4, 4, 0, 0]} /></BarChart></ResponsiveContainer></div></div>;
}

function ReportMetric({ label, value }: { label: string; value: unknown }) { return <div className="rounded-md bg-muted p-3"><p className="text-xs text-muted-foreground">{label}</p><p className="mt-1 font-semibold">{value == null ? "—" : typeof value === "number" ? value.toLocaleString() : String(value)}</p></div>; }

type CleanerCandidate = { cleaner_id: string; full_name: string; service_area: string; rating: number | null; distance_km: number | null; current_assignments: number; score: number };

function AssignmentPanel({ booking, can, onBookingChanged }: { booking: Booking; can: (...permissions: string[]) => boolean; onBookingChanged: (booking: Booking) => void }) {
  const [cleaners, setCleaners] = useState<Cleaner[]>([]);
  const [search, setSearch] = useState("");
  const [selectedCleanerIds, setSelectedCleanerIds] = useState<string[]>([]);
  const [selectedCleanerNames, setSelectedCleanerNames] = useState<Record<string, string>>({});
  const [payoutAmounts, setPayoutAmounts] = useState<Record<string, string>>({});
  const [commissionRate, setCommissionRate] = useState<number | null>(null);
  const [showResults, setShowResults] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const assignable = ["awaiting_assignment", "assigned"].includes(booking.status);
  const targetCents = commissionRate == null ? null : Math.round(Number(booking.quoted_price) * (100 - commissionRate));
  const enteredCents = selectedCleanerIds.reduce((total, id) => total + Math.round(Number(payoutAmounts[id] || 0) * 100), 0);
  const grossCents = Math.round(Number(booking.quoted_price) * 100);
  const payoutInputsValid = selectedCleanerIds.length > 0 && selectedCleanerIds.every((id) => Number.isFinite(Number(payoutAmounts[id])) && Number(payoutAmounts[id]) > 0) && enteredCents <= grossCents;
  const loadCleaners = async (query = "") => {
    if (!assignable || !can("bookings.assign") || !can("cleaners.read")) return;
    if (query.trim().length === 1) { setCleaners([]); return; }
    setLoading(true);
    try { setError(null); setCleaners(await cleanersApi.list({ status: "active", ...(query.trim().length >= 2 ? { search: query.trim() } : {}) })); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to load active cleaners."); }
    finally { setLoading(false); }
  };
  useEffect(() => { void loadCleaners(); }, [booking.id, booking.status]);
  useEffect(() => {
    if (!can("commissions.read")) return;
    let active = true;
    void financeSettingsApi.get().then((setting) => { if (active) setCommissionRate(Number(setting.commission_rate_percent)); }).catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Unable to load the current payout rate."); });
    return () => { active = false; };
  }, [can]);
  useEffect(() => {
    const assigned = booking.team_assignments?.length ? booking.team_assignments.map((item) => item.cleaner_id) : booking.cleaner ? [booking.cleaner.id] : [];
    setSelectedCleanerIds(assigned);
    setSelectedCleanerNames(Object.fromEntries((booking.team_assignments ?? []).map((item) => [item.cleaner_id, item.cleaner.full_name])));
    if (!booking.team_assignments?.length && booking.cleaner) setSelectedCleanerNames({ [booking.cleaner.id]: booking.cleaner.full_name });
    setPayoutAmounts(Object.fromEntries((booking.team_assignments ?? []).map((item) => [item.cleaner_id, Number(item.payout_amount).toFixed(2)])));
  }, [booking.id, booking.team_assignments, booking.cleaner?.id]);
  useEffect(() => { const query = search.trim(); if (!showResults || query.length === 1) return; const timer = window.setTimeout(() => { void loadCleaners(query); }, query.length >= 2 ? 250 : 0); return () => window.clearTimeout(timer); }, [search, showResults]);
  const distributePayout = (ids: string[]) => {
    if (targetCents == null || !ids.length) return {};
    const each = Math.floor(targetCents / ids.length);
    let remainder = targetCents - each * ids.length;
    return Object.fromEntries(ids.map((id) => {
      const cents = each + (remainder-- > 0 ? 1 : 0);
      return [id, (cents / 100).toFixed(2)];
    }));
  };
  useEffect(() => {
    if (booking.team_assignments?.length || commissionRate == null || !selectedCleanerIds.length) return;
    setPayoutAmounts(distributePayout(selectedCleanerIds));
  }, [booking.id, booking.team_assignments?.length, commissionRate, selectedCleanerIds.join(",")]);
  const toggleCleaner = (cleanerId: string) => {
    if (!selectedCleanerIds.includes(cleanerId) && selectedCleanerIds.length >= 8) { setError("A session can have up to eight cleaners."); return; }
    const next = selectedCleanerIds.includes(cleanerId) ? selectedCleanerIds.filter((id) => id !== cleanerId) : [...selectedCleanerIds, cleanerId];
    const name = cleaners.find((cleaner) => cleaner.id === cleanerId)?.full_name;
    setSelectedCleanerNames((current) => {
      const updated = { ...current };
      if (selectedCleanerIds.includes(cleanerId)) delete updated[cleanerId];
      else if (name) updated[cleanerId] = name;
      return updated;
    });
    setSelectedCleanerIds(next);
    setPayoutAmounts(distributePayout(next));
  };
  const assign = async () => {
    if (!payoutInputsValid) { setError(`Enter a positive payout for each cleaner. The team total cannot exceed ${booking.currency} ${(grossCents / 100).toFixed(2)}.`); return; }
    setLoading(true);
    try {
      setError(null);
      const updated = await bookingsApi.assignTeam(booking.id, selectedCleanerIds.map((cleaner_id) => ({ cleaner_id, payout_amount: Number(payoutAmounts[cleaner_id]) })), "Assigned from booking details.");
      onBookingChanged(updated);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to update cleaner team."); }
    finally { setLoading(false); }
  };
  if (!can("bookings.assign") || !assignable) return null;
  return <section className="space-y-3 rounded-lg border p-4"><div className="flex flex-wrap items-start justify-between gap-2"><div><h3 className="font-medium">Assign cleaner team</h3><p className="text-xs text-muted-foreground">First selected is the lead cleaner. Add up to eight active cleaners and enter each payout amount; the combined payout cannot exceed the booking total.</p></div><Button type="button" size="sm" variant="outline" disabled={loading} onClick={() => void loadCleaners(search)}>Refresh</Button></div>{!can("cleaners.read") ? <p className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">You need cleaner-view access to select cleaners for this booking.</p> : <><div className="relative"><Input value={search} onFocus={() => setShowResults(true)} onChange={(event) => { setSearch(event.target.value); setShowResults(true); }} placeholder="Search active cleaners to add or remove" aria-label="Search active cleaners" />{showResults && <div className="absolute z-20 mt-1 max-h-56 w-full overflow-y-auto rounded-md border bg-popover p-1 shadow-md">{loading ? <p className="px-3 py-2 text-sm text-muted-foreground">Searching cleaners…</p> : cleaners.filter((cleaner) => cleaner.is_available || selectedCleanerIds.includes(cleaner.id)).length ? cleaners.filter((cleaner) => cleaner.is_available || selectedCleanerIds.includes(cleaner.id)).map((cleaner) => <button key={cleaner.id} type="button" className="flex w-full items-center justify-between rounded-sm px-3 py-2 text-left text-sm hover:bg-muted" onClick={() => toggleCleaner(cleaner.id)}><span><span className="block font-medium">{cleaner.full_name}</span><span className="block text-xs text-muted-foreground">{cleaner.phone} · {cleaner.service_area || "Area not set"}{cleaner.is_available ? " · Available" : ""}</span></span><span className="text-xs font-medium">{selectedCleanerIds.includes(cleaner.id) ? "Selected · remove" : "Add"}</span></button>) : <p className="px-3 py-2 text-sm text-muted-foreground">{search.trim().length === 1 ? "Type one more character to search." : "No available active cleaners found."}</p>}</div>}</div>{selectedCleanerIds.length > 0 && <div className="space-y-2 rounded-md border p-3"><p className="text-sm font-medium">Cleaner team and payout amounts</p>{selectedCleanerIds.map((id) => <div key={id} className="grid grid-cols-[minmax(0,1fr)_9rem] items-center gap-3"><span className="truncate text-sm">{selectedCleanerNames[id] ?? "Cleaner"}</span><Input aria-label={`Payout amount for ${id}`} type="number" min="0.01" step="0.01" value={payoutAmounts[id] ?? ""} onChange={(event) => setPayoutAmounts({ ...payoutAmounts, [id]: event.target.value })} /></div>)}<div className="flex justify-between border-t pt-2 text-sm"><span>Assigned payout total</span><span className={enteredCents <= grossCents ? "font-semibold text-emerald-700" : "font-semibold text-destructive"}>{booking.currency} {(enteredCents / 100).toFixed(2)} / {booking.currency} {(grossCents / 100).toFixed(2)} max</span></div><p className="text-xs text-muted-foreground">Enter the amount for each cleaner. Current commission settings suggest a combined cleaner share of {targetCents == null ? "—" : `${booking.currency} ${(targetCents / 100).toFixed(2)}`}; you can set the split per cleaner as needed.</p></div>}<div className="flex justify-end"><Button type="button" disabled={loading || !payoutInputsValid} onClick={() => void assign()}>{loading ? "Saving team…" : "Save cleaner team"}</Button></div></>}{error && <p className="text-sm text-destructive">{error}</p>}</section>;
}

function CreateBookingDialog({ open, onOpenChange, onCreated }: { open: boolean; onOpenChange: (open: boolean) => void; onCreated: (booking: Booking, phone: string) => void }) {
  const [services, setServices] = useState<Service[]>([]);
  const [propertyTypes, setPropertyTypes] = useState<PropertyType[]>([]);
  const [customers, setCustomers] = useState<ApiUser[]>([]);
  const [customerQuery, setCustomerQuery] = useState("");
  const [customerSearchState, setCustomerSearchState] = useState<"idle" | "searching" | "done" | "error">("idle");
  const [customer, setCustomer] = useState<ApiUser | null>(null);
  const [customerMode, setCustomerMode] = useState<"registered" | "guest">("registered");
  const [guestCustomer, setGuestCustomer] = useState({ full_name: "", phone: "", email: "" });
  const [serviceId, setServiceId] = useState("");
  const [packageId, setPackageId] = useState("");
  const [requestedHours, setRequestedHours] = useState("1");
  const [propertyTypeId, setPropertyTypeId] = useState("");
  const [propertyDetails, setPropertyDetails] = useState<Record<string, unknown>>({});
  const [addons, setAddons] = useState<Record<string, number>>({});
  const [form, setForm] = useState(emptyBookingForm);
  const [quote, setQuote] = useState<Record<string, unknown> | null>(null);
  const [quoteSignature, setQuoteSignature] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [loadingCatalog, setLoadingCatalog] = useState(false);
  const bookingServices = useMemo(() => services.flatMap((service) => [service, ...service.sub_services]), [services]);
  const selectedService = useMemo(() => bookingServices.find((service) => service.id === serviceId) ?? null, [bookingServices, serviceId]);
  const selectedPackage = useMemo(() => selectedService?.packages.find((item) => item.id === packageId) ?? null, [selectedService, packageId]);
  const selectedPropertyType = useMemo(() => propertyTypes.find((item) => item.id === propertyTypeId) ?? null, [propertyTypes, propertyTypeId]);
  const isRecurring = Boolean(selectedPackage && selectedPackage.billing_cycle !== "one_time");
  const isHourly = selectedPackage?.pricing_model === "hourly";
  const selectedAddons = () => Object.entries(addons).filter(([, quantity]) => quantity > 0).map(([additional_service_id, quantity]) => ({ additional_service_id, quantity }));
  const pricingPayload = () => ({
    service_type_id: serviceId, service_package_id: packageId, property_type_id: propertyTypeId, property_details: propertyDetails,
    ...(isHourly ? { requested_hours: Number(requestedHours) } : {}),
    ...(selectedAddons().length ? { additional_services: selectedAddons() } : {}),
  });
  const currentQuoteSignature = () => JSON.stringify(pricingPayload());
  const missingPropertyFields = selectedPropertyType?.fields.filter((field) => field.required && (propertyDetails[field.key] === undefined || propertyDetails[field.key] === "")) ?? [];
  const quoteIsCurrent = Boolean(quote && quoteSignature === currentQuoteSignature());
  const reset = () => { setCustomerQuery(""); setCustomerSearchState("idle"); setCustomer(null); setCustomerMode("registered"); setGuestCustomer({ full_name: "", phone: "", email: "" }); setCustomers([]); setServiceId(""); setPackageId(""); setRequestedHours("1"); setPropertyTypeId(""); setPropertyDetails({}); setAddons({}); setForm(emptyBookingForm); setQuote(null); setQuoteSignature(""); setError(null); };
  useEffect(() => {
    if (!open) return;
    setLoadingCatalog(true);
    Promise.all([servicesApi.list(), bookingsApi.propertyTypes()]).then(([catalog, types]) => { setServices(catalog); setPropertyTypes(types); }).catch((cause) => setError(cause instanceof Error ? cause.message : "Unable to load booking form data.")).finally(() => setLoadingCatalog(false));
  }, [open]);
  useEffect(() => {
    let active = true;
    if (customerQuery.trim().length < 2 || customer?.full_name === customerQuery) { setCustomers([]); setCustomerSearchState("idle"); return () => { active = false; }; }
    setCustomers([]);
    setCustomerSearchState("searching");
    const timer = window.setTimeout(() => { void usersApi.list("customer", customerQuery).then((results) => { if (active) { setCustomers(results); setCustomerSearchState("done"); } }).catch((cause) => { if (active) { setCustomerSearchState("error"); setError(cause instanceof Error ? cause.message : "Unable to search customers."); } }); }, 300);
    return () => { active = false; window.clearTimeout(timer); };
  }, [customerQuery, customer]);
  const calculateQuote = async () => {
    if (!serviceId || !packageId || !propertyTypeId) { setError("Select a service, package, and property type before calculating a quote."); return; }
    if (isHourly && (!Number.isFinite(Number(requestedHours)) || Number(requestedHours) <= 0)) { setError("Enter the requested number of hours for this hourly package."); return; }
    if (missingPropertyFields.length) { setError(`Complete required property field${missingPropertyFields.length === 1 ? "" : "s"}: ${missingPropertyFields.map((field) => field.label).join(", ")}.`); return; }
    try { setError(null); setQuote(await bookingsApi.quote(pricingPayload())); setQuoteSignature(currentQuoteSignature()); } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to calculate the quote."); }
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if ((customerMode === "registered" && !customer) || (customerMode === "guest" && (!guestCustomer.full_name.trim() || !guestCustomer.phone.trim())) || !serviceId || !packageId || !form.scheduled_for || !propertyTypeId) { setError("Enter customer contact details and select a service, package, property type, and future appointment time."); return; }
    if (isHourly && (!Number.isFinite(Number(requestedHours)) || Number(requestedHours) <= 0)) { setError("Enter the requested number of hours for this hourly package."); return; }
    if (missingPropertyFields.length) { setError(`Complete required property field${missingPropertyFields.length === 1 ? "" : "s"}: ${missingPropertyFields.map((field) => field.label).join(", ")}.`); return; }
    if (!quoteIsCurrent) { setError("Calculate a current quote before creating this booking."); return; }
    if (!form.address_line.trim() || !form.latitude || !form.longitude) { setError("Search for the address and select a suggestion, or place a pin on the map."); return; }
    setSaving(true);
    try {
      const payload = { ...(customerMode === "registered" ? { customer_id: customer!.id } : { guest_customer: { full_name: guestCustomer.full_name.trim(), phone: guestCustomer.phone.trim(), ...(guestCustomer.email.trim() ? { email: guestCustomer.email.trim() } : {}) } }), defer_demo_payment_confirmation: true, ...pricingPayload(), scheduled_for: new Date(form.scheduled_for).toISOString(), ...(form.special_instructions ? { special_instructions: form.special_instructions } : {}), ...(form.additional_notes ? { additional_notes: form.additional_notes } : {}), ...(isRecurring && form.recurrence_end_date ? { recurrence_end_date: form.recurrence_end_date } : {}), ...(isRecurring && form.session_days ? { session_days_of_month: form.session_days.split(",").map((value) => Number(value.trim())).filter((value) => Number.isInteger(value) && value >= 1 && value <= 28) } : {}), address_line: form.address_line.trim(), city: form.city.trim() || undefined, latitude: Number(form.latitude), longitude: Number(form.longitude) };
      const created = await bookingsApi.create(payload); const phone = customerMode === "registered" ? customer?.phone ?? "" : guestCustomer.phone; onOpenChange(false); reset(); onCreated(created, phone);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "Unable to create booking."); } finally { setSaving(false); }
  };
  const staleQuote = () => { setQuote(null); setQuoteSignature(""); };
  return <Dialog open={open} onOpenChange={(next) => { onOpenChange(next); if (!next) reset(); }}><DialogContent className="max-h-[90vh] max-w-4xl overflow-y-auto"><DialogHeader><DialogTitle>Create staff-assisted booking</DialogTitle></DialogHeader>
    <form noValidate onSubmit={submit} className="space-y-6">
      {error && <p className="text-sm text-destructive">{error}</p>}
      <section className="space-y-3"><h3 className="font-medium">1. Customer</h3><div className="flex gap-2"><Button type="button" size="sm" variant={customerMode === "registered" ? "default" : "outline"} onClick={() => setCustomerMode("registered")}>Registered customer</Button><Button type="button" size="sm" variant={customerMode === "guest" ? "default" : "outline"} onClick={() => { setCustomerMode("guest"); setCustomer(null); }}>Book without an account</Button></div>{customerMode === "registered" && <><div className="relative"><Label>Find active customer</Label><Input className="mt-1" value={customerQuery} onChange={(event) => { setCustomer(null); setCustomerQuery(event.target.value); }} placeholder="Search by name, email, or phone" />{customers.length > 0 && <div className="absolute z-10 mt-1 max-h-44 w-full overflow-y-auto rounded-md border bg-popover p-1 shadow-md">{customers.map((item) => <button key={item.id} type="button" className="w-full rounded p-2 text-left text-sm hover:bg-muted" onClick={() => { setCustomer(item); setCustomerQuery(item.full_name); setCustomers([]); }}><span className="font-medium">{item.full_name}</span><span className="ml-2 text-muted-foreground">{item.email ?? item.phone ?? ""}</span></button>)}</div>}{customerSearchState === "searching" && customerQuery.trim().length >= 2 && <p className="mt-2 text-sm text-muted-foreground">Searching users…</p>}{customerSearchState === "done" && customers.length === 0 && <p className="mt-2 text-sm text-muted-foreground">No users found matching “{customerQuery.trim()}”. Try a different name, email, or phone number.</p>}</div>{customer && <div className="rounded-md border border-primary/20 bg-primary/5 p-3 text-sm"><b>{customer.full_name}</b> · {customer.email ?? customer.phone ?? "No contact details"}</div>}</>}{customerMode === "guest" && <div className="grid gap-3 sm:grid-cols-2"><Field label="Customer name"><Input required value={guestCustomer.full_name} onChange={(event) => setGuestCustomer({ ...guestCustomer, full_name: event.target.value })} placeholder="Full name" /></Field><Field label="M-Pesa phone"><Input required type="tel" autoComplete="tel" value={guestCustomer.phone} onChange={(event) => setGuestCustomer({ ...guestCustomer, phone: event.target.value })} placeholder="0712 345 678" /></Field><Field label="Email (optional)"><Input type="email" autoComplete="email" value={guestCustomer.email} onChange={(event) => setGuestCustomer({ ...guestCustomer, email: event.target.value })} placeholder="name@example.com" /></Field><p className="self-end text-xs text-muted-foreground">We’ll save a passwordless customer record for booking and payment history. No login is created.</p></div>}</section>
      <section className="space-y-3"><h3 className="font-medium">2. Service and package</h3><div className="grid gap-4 sm:grid-cols-2"><Field label="Service"><select disabled={loadingCatalog} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm disabled:opacity-60" value={serviceId} onChange={(event) => { setServiceId(event.target.value); setPackageId(""); setRequestedHours("1"); setAddons({}); staleQuote(); }}><option value="">{loadingCatalog ? "Loading services…" : "Select service"}</option>{bookingServices.filter((item) => item.is_active !== false).map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}</select>{!loadingCatalog && !bookingServices.length && <p className="mt-1 text-xs text-destructive">No services are available. Refresh the catalogue and try again.</p>}</Field><Field label="Package"><select disabled={!selectedService || loadingCatalog} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm disabled:opacity-60" value={packageId} onChange={(event) => { setPackageId(event.target.value); setRequestedHours("1"); staleQuote(); }}><option value="">Select package</option>{selectedService?.packages.filter((item) => item.is_active !== false).map((item) => <option key={item.id} value={item.id}>{item.name} · {item.currency} {Number(item.price).toLocaleString()} ({item.billing_cycle.replaceAll("_", " ")})</option>)}</select></Field></div>{isHourly && <div className="max-w-xs"><Field label="Requested hours"><Input id="requested-hours" type="number" min="0.5" step="0.5" required value={requestedHours} onChange={(event) => { setRequestedHours(event.target.value); staleQuote(); }} /><span className="text-xs text-muted-foreground">Enter the number of hours needed for this booking.</span></Field></div>}{selectedService && selectedService.additional_services.filter((item) => item.is_active !== false).length > 0 && <div><Label>Add-ons</Label><div className="mt-2 grid gap-2 sm:grid-cols-2">{selectedService.additional_services.filter((item) => item.is_active !== false).map((item) => <div className="flex items-center justify-between rounded-md border p-3" key={item.id}><div><p className="text-sm font-medium">{item.name}</p><p className="text-xs text-muted-foreground">{item.currency} {Number(item.rate).toLocaleString()} {item.applies_per_session ? "per session" : "once"}</p></div><div className="flex items-center gap-2"><Button type="button" variant="outline" size="sm" onClick={() => { setAddons({ ...addons, [item.id]: Math.max(0, (addons[item.id] ?? 0) - 1) }); staleQuote(); }}>−</Button><span>{addons[item.id] ?? 0}</span><Button type="button" variant="outline" size="sm" disabled={(addons[item.id] ?? 0) >= (item.maximum_quantity ?? 100)} onClick={() => { setAddons({ ...addons, [item.id]: (addons[item.id] ?? 0) + 1 }); staleQuote(); }}>+</Button></div></div>)}</div></div>}</section>
      <section className="space-y-4"><div><h3 className="font-medium">3. Schedule, property, and address</h3><p className="mt-1 text-sm text-muted-foreground">Search for the customer’s address and choose a suggestion, or open the map and place the pin. Coordinates are saved automatically.</p></div><div className="grid gap-4 sm:grid-cols-2"><Field label="Date and time"><Input required type="datetime-local" value={form.scheduled_for} onChange={(event) => setForm({ ...form, scheduled_for: event.target.value })} /></Field><Field label="Property type"><select required disabled={loadingCatalog} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm disabled:opacity-60" value={propertyTypeId} onChange={(event) => { setPropertyTypeId(event.target.value); setPropertyDetails({}); staleQuote(); }}><option value="">{loadingCatalog ? "Loading property types…" : "Select property type"}</option>{propertyTypes.map((type) => <option key={type.id} value={type.id}>{type.name}</option>)}</select></Field>{selectedPropertyType?.fields.map((field) => <Field key={field.key} label={`${field.label}${field.required ? " *" : ""}`}>{field.type === "select" ? <select required={field.required} className="h-10 w-full rounded-md border border-input bg-background px-3 text-sm" value={String(propertyDetails[field.key] ?? "")} onChange={(event) => { setPropertyDetails({ ...propertyDetails, [field.key]: event.target.value }); staleQuote(); }}><option value="">Select {field.label}</option>{field.options.map((option) => <option key={option} value={option}>{option}</option>)}</select> : field.type === "boolean" ? <label className="flex h-10 items-center gap-2 rounded-md border border-input px-3 text-sm"><input type="checkbox" checked={Boolean(propertyDetails[field.key])} onChange={(event) => { setPropertyDetails({ ...propertyDetails, [field.key]: event.target.checked }); staleQuote(); }} />{field.label}</label> : <Input required={field.required} type={field.type === "number" ? "number" : "text"} min={field.type === "number" ? "0" : undefined} value={String(propertyDetails[field.key] ?? "")} onChange={(event) => { const value = field.type === "number" && event.target.value !== "" ? Number(event.target.value) : event.target.value; setPropertyDetails({ ...propertyDetails, [field.key]: value }); staleQuote(); }} />}</Field>)}</div>{!loadingCatalog && !propertyTypes.length && <p className="rounded-md border border-dashed p-3 text-sm text-destructive">No active property types are available. An administrator must create and activate one before a booking can be quoted.</p>}<LocationPicker latitude={form.latitude} longitude={form.longitude} city={form.city} address={form.address_line} onChange={(val: LocationPickerValue) => setForm({ ...form, latitude: val.latitude != null ? String(val.latitude) : "", longitude: val.longitude != null ? String(val.longitude) : "", city: val.city || form.city, address_line: val.address || form.address_line })} label="Customer address" placeholder="Type a street, building, or landmark…" showMapDefault={false} showCoordinates={false} mapSelectionOnly /><div className="grid gap-4 sm:grid-cols-2"><Field label="Special instructions"><Input value={form.special_instructions} onChange={(event) => setForm({ ...form, special_instructions: event.target.value })} placeholder="Call on arrival" /></Field><Field label="Internal notes"><Input value={form.additional_notes} onChange={(event) => setForm({ ...form, additional_notes: event.target.value })} placeholder="Parking or access notes" /></Field></div></section>
      <section className="rounded-md border p-4"><div className="flex flex-wrap items-center justify-between gap-3"><div><h3 className="font-medium">Server-generated quote</h3><p className="text-sm text-muted-foreground">Pricing is calculated by the booking service and locked when this session is created.</p></div><Button type="button" variant="outline" onClick={() => void calculateQuote()}>Calculate quote</Button></div>{quote && <div className="mt-4 space-y-4 text-sm"><div className="grid gap-3 sm:grid-cols-4"><QuoteItem label="Base price" value={`${quote.currency ?? ""} ${Number(quote.base_price ?? 0).toLocaleString()}`} /><QuoteItem label="Package total" value={`${quote.currency ?? ""} ${Number(quote.package_total ?? quote.base_price ?? 0).toLocaleString()}`} />{Array.isArray(quote.additional_service_items) && quote.additional_service_items.length > 0 && <QuoteItem label="Add-ons" value={`${quote.currency ?? ""} ${Number(quote.additional_services_total ?? 0).toLocaleString()}`} />}<QuoteItem label="Total per session" value={`${quote.currency ?? ""} ${Number(quote.total_price ?? 0).toLocaleString()}`} /></div><div className="rounded-md bg-muted/60 p-3"><p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">Calculation</p><p className="mt-1">{String(quote.calculation ?? quote.calculation_explanation ?? "Server quote ready.")}</p></div>{Array.isArray(quote.additional_service_items) && quote.additional_service_items.length > 0 && <div><p className="mb-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">Add-on calculation</p><div className="divide-y rounded-md border">{(quote.additional_service_items as Array<Record<string, unknown>>).map((item) => <div key={String(item.additional_service_id)} className="flex flex-wrap items-center justify-between gap-2 p-3"><div><p className="font-medium">{String(item.name ?? "Add-on")}</p><p className="text-xs text-muted-foreground">{Number(item.quantity ?? 1)} × {String(item.currency ?? quote.currency ?? "")} {Number(item.unit_rate ?? 0).toLocaleString()}{item.applies_per_session ? " per session" : ""}{Number(item.charged_sessions ?? 1) > 1 ? ` × ${Number(item.charged_sessions)} sessions` : ""}</p></div><p className="font-medium">{String(item.currency ?? quote.currency ?? "")} {Number(item.total_price ?? 0).toLocaleString()}</p></div>)}</div></div>}{Boolean(quote.is_recurring) && <p className="text-xs text-muted-foreground">Recurring package: {String(quote.visits_per_cycle ?? 1)} visit(s) per cycle for {String(quote.commitment_cycles ?? "—")} cycle(s).</p>}</div>}</section>
      <div className="border-t pt-4"><p className="mb-3 text-xs text-muted-foreground">Before creating: select a customer, service, package, future session time, property type, complete its required fields, calculate a current quote, and select the customer’s address from suggestions or place a pin on the map.</p>{error && <p role="alert" className="mb-3 text-sm text-destructive">{error}</p>}<div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button><Button type="submit" disabled={saving || !quoteIsCurrent}>{saving ? "Creating…" : isRecurring ? "Create plan and sessions" : "Create booking"}</Button></div></div>
    </form>
  </DialogContent></Dialog>;
}

function Field({ label, children }: { label: string; children: React.ReactNode }) { return <div className="grid gap-1.5"><Label>{label}</Label>{children}</div>; }
function QuoteItem({ label, value }: { label: string; value: string }) { return <div><p className="text-xs text-muted-foreground">{label}</p><p className="font-medium">{value}</p></div>; }
