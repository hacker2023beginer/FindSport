package by.findsport.web.mapper;

import by.findsport.service.AdminDashboardService;
import by.findsport.service.CatalogService;
import by.findsport.service.HomeService;
import by.findsport.service.MfaService;
import by.findsport.service.PlatformSettingsService;
import by.findsport.web.dto.AdminDashboardResponse;
import by.findsport.web.dto.CatalogItemResponse;
import by.findsport.web.dto.CatalogResponse;
import by.findsport.web.dto.MapMarkerResponse;
import by.findsport.web.dto.MfaConfirmResponse;
import by.findsport.web.dto.MfaSetupResponse;
import by.findsport.web.dto.MfaStatusResponse;
import by.findsport.web.dto.PopularSportResponse;
import by.findsport.web.dto.SystemStatusResponse;
import java.util.List;
import org.mapstruct.Mapper;
import org.mapstruct.Mapping;

/**
 * Compile-time маппер сервисных проекций в DTO REST API (MapStruct).
 */
@Mapper(componentModel = "spring")
public interface CatalogDtoMapper {

    @Mapping(target = "objectType", source = "type")
    @Mapping(target = "minPrice", source = "price")
    CatalogItemResponse toCatalogItem(CatalogService.CatalogItemView view);

    List<CatalogItemResponse> toCatalogItems(List<CatalogService.CatalogItemView> views);

    @Mapping(target = "countsByType", source = "byType")
    @Mapping(target = "countsBySport", source = "bySport")
    CatalogResponse toCatalogResponse(CatalogService.CatalogResult result);

    MapMarkerResponse toMapMarker(CatalogService.MapMarkerView view);

    List<MapMarkerResponse> toMapMarkers(List<CatalogService.MapMarkerView> views);

    PopularSportResponse toPopularSport(HomeService.PopularSportView view);

    List<PopularSportResponse> toPopularSports(List<HomeService.PopularSportView> views);

    AdminDashboardResponse.ChartPoint toChartPoint(AdminDashboardService.ChartPoint point);

    @Mapping(target = "users", source = "usersTotal")
    @Mapping(target = "providers", source = "providersTotal")
    @Mapping(target = "events", source = "eventsTotal")
    @Mapping(target = "publishedEvents", source = "eventsPublished")
    @Mapping(target = "bookings", source = "bookingsTotal")
    @Mapping(target = "pendingBookings", source = "bookingsActive")
    @Mapping(target = "reviews", source = "reviewsTotal")
    @Mapping(target = "pendingReviews", source = "reviewsPending")
    @Mapping(target = "pendingModerations", source = "moderationsPending")
    @Mapping(target = "pendingEventModerations", source = "eventModerationsPending")
    @Mapping(target = "pendingProviderModerations", source = "providerModerationsPending")
    AdminDashboardResponse toDashboard(AdminDashboardService.DashboardStats stats);

    MfaStatusResponse toMfaStatus(MfaService.MfaStatus status);

    MfaSetupResponse toMfaSetup(MfaService.MfaSetup setup);

    MfaConfirmResponse toMfaConfirm(MfaService.MfaConfirmation confirmation);

    SystemStatusResponse toSystemStatus(PlatformSettingsService.MaintenanceStatus status);
}
