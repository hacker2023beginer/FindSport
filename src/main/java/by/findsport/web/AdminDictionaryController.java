package by.findsport.web;

import by.findsport.config.OpenApiConfig;
import by.findsport.domain.Language;
import by.findsport.service.DictionaryService;
import by.findsport.web.dto.AdminLocalityRequest;
import by.findsport.web.dto.AdminSportRequest;
import by.findsport.web.dto.AdminSportResponse;
import by.findsport.web.dto.LocalityResponse;
import by.findsport.web.mapper.ApiMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Управление справочниками видов спорта и населенных пунктов (ТЗ п. 4.5.3, 4.5.7). */
@Tag(name = "Администрирование: справочники", description = "CRUD видов спорта и населенных пунктов РБ")
@SecurityRequirement(name = OpenApiConfig.SESSION_AUTH)
@RestController
@RequestMapping("/api/v1/admin")
@RequiredArgsConstructor
public class AdminDictionaryController {

    private final DictionaryService dictionaries;

    @Operation(summary = "Список видов спорта (RU/EN)")
    @GetMapping("/sports")
    public List<AdminSportResponse> listSports() {
        return dictionaries.sports().stream().map(ApiMapper::adminSport).toList();
    }

    @Operation(summary = "Добавить вид спорта")
    @PostMapping("/sports")
    @ResponseStatus(HttpStatus.CREATED)
    public AdminSportResponse createSport(@Valid @RequestBody AdminSportRequest request) {
        return ApiMapper.adminSport(dictionaries.createSport(request.code(), request.name().toDomain()));
    }

    @Operation(summary = "Обновить вид спорта")
    @PutMapping("/sports/{id}")
    public AdminSportResponse updateSport(@PathVariable Long id, @Valid @RequestBody AdminSportRequest request) {
        return ApiMapper.adminSport(dictionaries.updateSport(id, request.code(), request.name().toDomain()));
    }

    @Operation(summary = "Удалить вид спорта")
    @DeleteMapping("/sports/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteSport(@PathVariable Long id) {
        dictionaries.deleteSport(id);
    }

    @Operation(summary = "Список населенных пунктов с координатами")
    @GetMapping("/localities")
    public List<LocalityResponse> listLocalities(Locale locale) {
        Language language = Language.from(locale);
        return dictionaries.localities(null).stream().map(l -> ApiMapper.locality(l, language)).toList();
    }

    @Operation(summary = "Добавить населенный пункт")
    @PostMapping("/localities")
    @ResponseStatus(HttpStatus.CREATED)
    public LocalityResponse createLocality(@Valid @RequestBody AdminLocalityRequest request, Locale locale) {
        return ApiMapper.locality(dictionaries.createLocality(
                request.nameRu(), request.nameEn(), request.regionCode(), request.latitude(), request.longitude()),
                Language.from(locale));
    }

    @Operation(summary = "Обновить населенный пункт")
    @PutMapping("/localities/{id}")
    public LocalityResponse updateLocality(@PathVariable Long id, @Valid @RequestBody AdminLocalityRequest request,
                                           Locale locale) {
        return ApiMapper.locality(dictionaries.updateLocality(
                id, request.nameRu(), request.nameEn(), request.regionCode(), request.latitude(), request.longitude()),
                Language.from(locale));
    }

    @Operation(summary = "Удалить населенный пункт")
    @DeleteMapping("/localities/{id}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void deleteLocality(@PathVariable Long id) {
        dictionaries.deleteLocality(id);
    }
}
