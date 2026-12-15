package by.findsport.service;

import by.findsport.domain.Booking;
import by.findsport.domain.Event;
import by.findsport.repository.BookingRepository;
import by.findsport.repository.EventRepository;
import java.io.IOException;
import java.io.StringWriter;
import java.io.UncheckedIOException;
import java.time.Instant;
import java.time.OffsetDateTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import lombok.RequiredArgsConstructor;
import org.apache.commons.csv.CSVFormat;
import org.apache.commons.csv.CSVPrinter;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Безопасная выгрузка административных реестров в CSV на базе Apache Commons CSV (ТЗ п. 4.5.6, 4.13.5).
 * Нейтрализует CSV-инъекции (формулы {@code =, +, -, @}) и форматирует даты в часовом поясе РБ.
 */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class AdminExportService {

    private static final ZoneId ZONE = ZoneId.of("Europe/Minsk");
    private static final DateTimeFormatter FORMATTER = DateTimeFormatter.ofPattern("yyyy-MM-dd HH:mm:ss");
    private static final CSVFormat CSV_FORMAT = CSVFormat.DEFAULT.builder().setDelimiter(';').build();

    private final BookingRepository bookings;
    private final EventRepository events;

    public String exportBookingsCsv() {
        StringWriter out = new StringWriter();
        out.write('\uFEFF');
        try (CSVPrinter printer = new CSVPrinter(out, CSV_FORMAT)) {
            printer.printRecord("id", "eventId", "event", "offer", "priceByn", "user", "status", "createdAt");
            var page = bookings.findAllBy(PageRequest.of(0, 5000, Sort.by(Sort.Order.desc("createdAt"))));
            for (Booking b : page) {
                printer.printRecord(
                        b.getId(),
                        b.getEvent().getId(),
                        safe(b.getEvent().getTitle().getRu()),
                        safe(b.getOffer().getTitle().getRu()),
                        b.getOffer().getPrice(),
                        safe(b.getUser().getEmail()),
                        b.getStatus().name(),
                        formatInstant(b.getCreatedAt()));
            }
        } catch (IOException e) {
            throw new UncheckedIOException("Не удалось сформировать CSV заявок", e);
        }
        return out.toString();
    }

    public String exportEventsCsv() {
        StringWriter out = new StringWriter();
        out.write('\uFEFF');
        try (CSVPrinter printer = new CSVPrinter(out, CSV_FORMAT)) {
            printer.printRecord("id", "title", "status", "provider", "region", "startsAt", "participantLimit");
            var page = events.findAllWithProviderBy(PageRequest.of(0, 5000, Sort.by(Sort.Order.asc("id"))));
            for (Event e : page) {
                printer.printRecord(
                        e.getId(),
                        safe(e.getTitle().getRu()),
                        e.getStatus().name(),
                        safe(e.getProvider().getName().getRu()),
                        safe(e.getRegion().getName().getRu()),
                        formatOffset(e.getStartsAt()),
                        e.getParticipantLimit() == null ? "" : e.getParticipantLimit());
            }
        } catch (IOException e) {
            throw new UncheckedIOException("Не удалось сформировать CSV мероприятий", e);
        }
        return out.toString();
    }

    /** Нейтрализация CSV Formula Injection для Excel/LibreOffice Calc (ТЗ п. 4.13.5). */
    static String safe(String raw) {
        if (raw == null || raw.isEmpty()) {
            return "";
        }
        String cleaned = raw.replace('\r', ' ').replace('\n', ' ');
        char first = cleaned.charAt(0);
        if (first == '=' || first == '+' || first == '-' || first == '@' || first == '\t') {
            return "'" + cleaned;
        }
        return cleaned;
    }

    private static String formatInstant(Instant instant) {
        return instant == null ? "" : FORMATTER.format(instant.atZone(ZONE));
    }

    private static String formatOffset(OffsetDateTime dt) {
        return dt == null ? "" : FORMATTER.format(dt.atZoneSameInstant(ZONE));
    }
}
