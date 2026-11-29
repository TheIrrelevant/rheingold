/*
 * ---metadata---
 * type: app-source
 * @description: EventKit bridge for macOS Calendar: read upcoming events, sync plan items tagged rheingold:<id> into one calendar.
 * last-updated: 2026-11-04
 * last-model: claude-opus-5-5
 * last-change: recurrence end date (until); earlier: new
 * usage: calendar read <days> | calendar sync <calendar title> < items.json
 * Only events whose notes carry a "rheingold:<id>" line are ever changed or removed.
 */
import EventKit
import Foundation

let store = EKEventStore()
let marker = "rheingold:"

func out(_ obj: Any) -> Never {
  let data = try! JSONSerialization.data(withJSONObject: obj, options: [.sortedKeys])
  FileHandle.standardOutput.write(data)
  FileHandle.standardOutput.write("\n".data(using: .utf8)!)
  exit(0)
}

func fail(_ message: String) -> Never { out(["ok": false, "error": message]) }

func requestAccess() -> Bool {
  let done = DispatchSemaphore(value: 0)
  var granted = false
  store.requestFullAccessToEvents { ok, _ in granted = ok; done.signal() }
  done.wait()
  return granted
}

func tag(_ event: EKEvent) -> String? {
  guard let notes = event.notes else { return nil }
  for line in notes.split(separator: "\n") where line.hasPrefix(marker) {
    return String(line.dropFirst(marker.count)).trimmingCharacters(in: .whitespaces)
  }
  return nil
}

let stamp = DateFormatter()
stamp.dateFormat = "yyyy-MM-dd HH:mm"
let day = DateFormatter()
day.dateFormat = "yyyy-MM-dd"

func readEvents(days: Int) -> Never {
  let start = Calendar.current.startOfDay(for: Date())
  let end = Calendar.current.date(byAdding: .day, value: days, to: start)!
  let events = store.events(matching: store.predicateForEvents(withStart: start, end: end, calendars: nil))
    .sorted { $0.startDate < $1.startDate }
  out(["ok": true, "events": events.map { event in [
    "title": event.title ?? "",
    "start": stamp.string(from: event.startDate),
    "end": stamp.string(from: event.endDate),
    "allDay": event.isAllDay,
    "calendar": event.calendar.title,
    "location": event.location ?? "",
    "fromPlan": tag(event) != nil
  ] }])
}

func recurrence(_ spec: [String: Any]) -> EKRecurrenceRule? {
  var end: EKRecurrenceEnd? = nil
  if let until = spec["until"] as? String, let last = day.date(from: until) {
    end = EKRecurrenceEnd(end: last.addingTimeInterval(86_399))
  }
  switch spec["freq"] as? String {
  case "daily":
    return EKRecurrenceRule(recurrenceWith: .daily, interval: 1, end: end)
  case "weekly":
    let days = (spec["days"] as? [Int] ?? []).compactMap { EKWeekday(rawValue: $0) }.map { EKRecurrenceDayOfWeek($0) }
    return EKRecurrenceRule(recurrenceWith: .weekly, interval: 1, daysOfTheWeek: days, daysOfTheMonth: nil,
                            monthsOfTheYear: nil, weeksOfTheYear: nil, daysOfTheYear: nil, setPositions: nil, end: end)
  case "monthly":
    let days = (spec["monthDays"] as? [Int] ?? []).map { NSNumber(value: $0) }
    return EKRecurrenceRule(recurrenceWith: .monthly, interval: 1, daysOfTheWeek: nil, daysOfTheMonth: days,
                            monthsOfTheYear: nil, weeksOfTheYear: nil, daysOfTheYear: nil, setPositions: nil, end: end)
  default:
    return nil
  }
}

func create(_ item: [String: Any], in calendar: EKCalendar) throws {
  guard let id = item["id"] as? String, let title = item["title"] as? String,
        let date = item["date"] as? String, let start = day.date(from: date) else { return }
  let event = EKEvent(eventStore: store)
  event.calendar = calendar
  event.title = title
  event.notes = "\(marker)\(id)\n\(item["notes"] as? String ?? "")"
  if let time = item["time"] as? String, let at = stamp.date(from: "\(date) \(time)") {
    event.startDate = at
    event.endDate = at.addingTimeInterval(Double(item["durationMin"] as? Int ?? 30) * 60)
  } else {
    event.isAllDay = true
    event.startDate = start
    event.endDate = start
  }
  if let minutes = item["alarmMin"] as? Int { event.addAlarm(EKAlarm(relativeOffset: Double(-minutes) * 60)) }
  if let spec = item["rrule"] as? [String: Any], let rule = recurrence(spec) { event.addRecurrenceRule(rule) }
  try store.save(event, span: .futureEvents, commit: false)
}

func sync(calendarTitle: String) -> Never {
  guard let calendar = store.calendars(for: .event).first(where: { $0.title == calendarTitle && $0.allowsContentModifications })
  else { fail("no writable calendar named \(calendarTitle)") }
  let input = FileHandle.standardInput.readDataToEndOfFile()
  guard let body = try? JSONSerialization.jsonObject(with: input) as? [String: Any],
        let items = body["items"] as? [[String: Any]] else { fail("stdin must be {\"items\": [...]}") }
  let wanted = Set(items.compactMap { $0["id"] as? String })
  let now = Date()
  let from = Calendar.current.date(byAdding: .day, value: -400, to: now)!
  let to = Calendar.current.date(byAdding: .day, value: 1000, to: now)!
  var existing: [String: EKEvent] = [:]
  for event in store.events(matching: store.predicateForEvents(withStart: from, end: to, calendars: [calendar])) {
    if let id = tag(event), existing[id] == nil { existing[id] = store.event(withIdentifier: event.eventIdentifier) ?? event }
  }
  var removed = 0, created = 0
  do {
    for (id, event) in existing where !wanted.contains(id) {
      try store.remove(event, span: .futureEvents, commit: false)
      removed += 1
    }
    for item in items where existing[item["id"] as? String ?? ""] == nil {
      try create(item, in: calendar)
      created += 1
    }
    try store.commit()
  } catch {
    store.reset()
    fail("sync failed: \(error.localizedDescription)")
  }
  out(["ok": true, "calendar": calendarTitle, "created": created, "removed": removed, "kept": items.count - created])
}

let args = CommandLine.arguments
guard args.count >= 2 else { fail("usage: calendar read <days> | calendar sync <calendar title>") }
guard requestAccess() else { fail("calendar access denied: allow it in System Settings > Privacy & Security > Calendars") }
if args[1] == "read" { readEvents(days: Int(args.count > 2 ? args[2] : "3") ?? 3) }
if args[1] == "sync", args.count > 2 { sync(calendarTitle: args[2]) }
fail("unknown command")
