package by.findsport.repository;

import by.findsport.domain.Locality;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface LocalityRepository extends JpaRepository<Locality, Long> {

    Optional<Locality> findFirstByNameRuIgnoreCase(String nameRu);

    Optional<Locality> findFirstByRegionCodeAndNameRuIgnoreCase(String regionCode, String nameRu);

    List<Locality> findByRegionCodeOrderByNameRu(String regionCode);

    List<Locality> findByRegionCodeInOrderByNameRu(Collection<String> regionCodes);

    List<Locality> findAllByOrderByNameRuAsc();

    boolean existsByRegionCodeAndNameRuIgnoreCase(String regionCode, String nameRu);
}
