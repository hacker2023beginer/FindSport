package by.findsport.service;

import by.findsport.domain.Locality;
import by.findsport.domain.LocalizedText;
import by.findsport.domain.Region;
import by.findsport.domain.Sport;
import by.findsport.repository.LocalityRepository;
import by.findsport.repository.RegionRepository;
import by.findsport.repository.SportRepository;
import by.findsport.service.exception.ConflictException;
import by.findsport.service.exception.FieldRejectedException;
import by.findsport.service.exception.NotFoundException;
import java.math.BigDecimal;
import java.util.List;
import java.util.Locale;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Справочники видов спорта, регионов и населенных пунктов с административным CRUD (ТЗ п. 4.5.3, 4.5.7). */
@Service
@RequiredArgsConstructor
@Transactional(readOnly = true)
public class DictionaryService {

    private static final Sort BY_NAME = Sort.by("name.ru");

    private final RegionRepository regions;
    private final SportRepository sports;
    private final LocalityRepository localities;

    public List<Region> regions() {
        return regions.findAll(BY_NAME);
    }

    public List<Sport> sports() {
        return sports.findAll(BY_NAME);
    }

    public List<Locality> localities(String regionCode) {
        if (regionCode != null && !regionCode.isBlank()) {
            return localities.findByRegionCodeOrderByNameRu(regionCode.trim().toUpperCase(Locale.ROOT));
        }
        return localities.findAllByOrderByNameRuAsc();
    }

    @Transactional
    public Sport createSport(String code, LocalizedText name) {
        String cleanCode = normalizeCode(code);
        if (sports.existsByCode(cleanCode)) {
            throw new ConflictException("Вид спорта с кодом «" + cleanCode + "» уже существует");
        }
        return sports.save(new Sport(cleanCode, name));
    }

    @Transactional
    public Sport updateSport(Long id, String code, LocalizedText name) {
        Sport sport = sports.findById(id).orElseThrow(() -> new NotFoundException("Вид спорта не найден"));
        String cleanCode = normalizeCode(code);
        if (!sport.getCode().equals(cleanCode) && sports.existsByCode(cleanCode)) {
            throw new ConflictException("Вид спорта с кодом «" + cleanCode + "» уже существует");
        }
        sport.setCode(cleanCode);
        sport.setName(name);
        return sport;
    }

    @Transactional
    public void deleteSport(Long id) {
        Sport sport = sports.findById(id).orElseThrow(() -> new NotFoundException("Вид спорта не найден"));
        sports.delete(sport);
        sports.flush();
    }

    @Transactional
    public Region updateRegion(Long id, LocalizedText name, BigDecimal latitude, BigDecimal longitude) {
        Region region = regions.findById(id).orElseThrow(() -> new NotFoundException("Регион не найден"));
        region.setName(name);
        if (latitude != null) {
            region.setLatitude(latitude);
        }
        if (longitude != null) {
            region.setLongitude(longitude);
        }
        return region;
    }

    @Transactional
    public Locality createLocality(String nameRu, String nameEn, String regionCode,
                                   BigDecimal latitude, BigDecimal longitude) {
        String cleanRegion = regionCode == null ? "" : regionCode.trim().toUpperCase(Locale.ROOT);
        if (!regions.existsByCode(cleanRegion)) {
            throw new FieldRejectedException("regionCode", "Указанная область не найдена");
        }
        String cleanRu = nameRu.trim();
        if (localities.existsByRegionCodeAndNameRuIgnoreCase(cleanRegion, cleanRu)) {
            throw new ConflictException("Населенный пункт «" + cleanRu + "» в этой области уже существует");
        }
        String cleanEn = nameEn == null || nameEn.isBlank() ? null : nameEn.trim();
        return localities.save(new Locality(cleanRu, cleanEn, cleanRegion, latitude, longitude));
    }

    @Transactional
    public Locality updateLocality(Long id, String nameRu, String nameEn, String regionCode,
                                   BigDecimal latitude, BigDecimal longitude) {
        Locality locality = localities.findById(id)
                .orElseThrow(() -> new NotFoundException("Населенный пункт не найден"));
        String cleanRegion = regionCode == null ? "" : regionCode.trim().toUpperCase(Locale.ROOT);
        if (!regions.existsByCode(cleanRegion)) {
            throw new FieldRejectedException("regionCode", "Указанная область не найдена");
        }
        locality.setNameRu(nameRu.trim());
        locality.setNameEn(nameEn == null || nameEn.isBlank() ? null : nameEn.trim());
        locality.setRegionCode(cleanRegion);
        locality.setLatitude(latitude);
        locality.setLongitude(longitude);
        return locality;
    }

    @Transactional
    public void deleteLocality(Long id) {
        Locality locality = localities.findById(id)
                .orElseThrow(() -> new NotFoundException("Населенный пункт не найден"));
        localities.delete(locality);
    }

    private static String normalizeCode(String code) {
        String clean = code == null ? "" : code.trim().toLowerCase(Locale.ROOT);
        if (clean.isEmpty() || !clean.matches("^[a-z0-9_-]{2,50}$")) {
            throw new FieldRejectedException("code", "Код должен содержать 2–50 латинских символов, цифр, «-» или «_»");
        }
        return clean;
    }
}
