package by.findsport.service;

import by.findsport.domain.Locality;
import by.findsport.domain.Region;
import by.findsport.domain.Sport;
import by.findsport.repository.LocalityRepository;
import by.findsport.repository.RegionRepository;
import by.findsport.repository.SportRepository;
import by.findsport.service.exception.InvalidReferenceException;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;
import org.springframework.util.StringUtils;

/** Проверка ссылок на справочники, присланных клиентом. */
@Component
@RequiredArgsConstructor
class ReferenceResolver {

    private final RegionRepository regions;
    private final SportRepository sports;
    private final LocalityRepository localities;

    Region region(Long id) {
        return regions.findById(id)
                .orElseThrow(() -> new InvalidReferenceException("regionId", "Регион не найден: " + id));
    }

    Set<Sport> sports(Set<Long> ids) {
        List<Sport> found = sports.findAllById(ids);
        if (found.size() != ids.size()) {
            throw new InvalidReferenceException("sportIds", "Указан несуществующий вид спорта");
        }
        return new LinkedHashSet<>(found);
    }

    /**
     * Населенный пункт берется только из справочника (ТЗ п. 4.2.6, 4.4.6): произвольное
     * название («Мухосранск») не принимается, иначе адрес и метка на карте были бы недостоверны.
     */
    Locality locality(String nameRu, Region region) {
        if (!StringUtils.hasText(nameRu)) {
            throw new InvalidReferenceException("address.locality", "Укажите населенный пункт из справочника");
        }
        String clean = nameRu.trim();
        return localities.findFirstByRegionCodeAndNameRuIgnoreCase(region.getCode(), clean)
                .or(() -> localities.findFirstByNameRuIgnoreCase(clean)
                        .filter(found -> found.getRegionCode().equals(region.getCode())))
                .or(() -> localities.findByRegionCodeOrderByNameRu(region.getCode()).stream()
                        .filter(found -> normalizeYo(found.getNameRu()).equalsIgnoreCase(normalizeYo(clean)))
                        .findFirst())
                .orElseThrow(() -> new InvalidReferenceException("address.locality",
                        "Населенный пункт «" + clean + "» не найден в справочнике области «"
                                + region.getName().getRu() + "». Выберите город из списка"));
    }

    /** Нормализация «ё»/«е»: старые адреса с «Могилев» совместимы со справочником «Могилёв». */
    private static String normalizeYo(String value) {
        return value.replace('ё', 'е').replace('Ё', 'Е');
    }
}
