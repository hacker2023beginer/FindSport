package by.findsport.web;

import by.findsport.domain.Language;
import by.findsport.service.HomeService;
import by.findsport.web.dto.HomeResponse;
import by.findsport.web.mapper.ApiMapper;
import by.findsport.web.mapper.CatalogDtoMapper;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Главная страница Платформы (ТЗ п. 4.6.3, 4.10.3).
 */
@Tag(name = "Главная страница (публичная)", description = "Ближайшие мероприятия, поставщики, виды спорта и регионы")
@RestController
@RequestMapping("/api/v1/home")
@RequiredArgsConstructor
public class HomeController {

    private final HomeService home;
    private final CatalogDtoMapper mapper;

    @Operation(summary = "Данные главной страницы")
    @GetMapping
    public HomeResponse home(Locale locale) {
        Language language = Language.from(locale);
        HomeService.HomeData data = home.home(language);
        return new HomeResponse(
                mapper.toCatalogItems(data.nearestEvents()),
                mapper.toCatalogItems(data.featuredProviders()),
                mapper.toPopularSports(data.popularSports()),
                data.regions().stream().map(r -> ApiMapper.region(r, language)).toList());
    }
}
