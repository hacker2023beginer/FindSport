package by.findsport.web;

import by.findsport.domain.Language;
import by.findsport.service.PlatformSettingsService;
import by.findsport.web.dto.SystemStatusResponse;
import by.findsport.web.mapper.CatalogDtoMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Публичный статус системы и планового обслуживания (ТЗ п. 4.12.2). */
@Tag(name = "Система", description = "Статус плановых работ платформы")
@RestController
@RequestMapping("/api/v1/system")
@RequiredArgsConstructor
public class SystemController {

    private final PlatformSettingsService settings;
    private final CatalogDtoMapper mapper;

    @Operation(summary = "Режим планового обслуживания")
    @GetMapping("/status")
    public SystemStatusResponse status(Locale locale) {
        return mapper.toSystemStatus(settings.maintenanceStatus(Language.from(locale)));
    }
}
