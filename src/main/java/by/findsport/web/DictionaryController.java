package by.findsport.web;

import by.findsport.domain.Language;
import by.findsport.service.DictionaryService;
import by.findsport.web.dto.DictionaryItemResponse;
import by.findsport.web.dto.LocalityResponse;
import by.findsport.web.mapper.ApiMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Справочники регионов, видов спорта и населенных пунктов РБ (ТЗ п. 4.4.6, 4.6.3, 4.7.2). */
@Tag(name = "Справочники", description = "Регионы, виды спорта и населенные пункты")
@RestController
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class DictionaryController {

    private final DictionaryService dictionaries;

    @Operation(summary = "Список областей и г. Минска")
    @GetMapping("/regions")
    public List<DictionaryItemResponse> regions(Locale locale) {
        Language language = Language.from(locale);
        return dictionaries.regions().stream().map(r -> ApiMapper.region(r, language)).toList();
    }

    @Operation(summary = "Список видов спорта")
    @GetMapping("/sports")
    public List<DictionaryItemResponse> sports(Locale locale) {
        Language language = Language.from(locale);
        return dictionaries.sports().stream().map(s -> ApiMapper.sport(s, language)).toList();
    }

    @Operation(summary = "Список населенных пунктов РБ с координатами")
    @GetMapping("/localities")
    public List<LocalityResponse> localities(@RequestParam(required = false) String regionCode, Locale locale) {
        Language language = Language.from(locale);
        return dictionaries.localities(regionCode).stream().map(l -> ApiMapper.locality(l, language)).toList();
    }
}
