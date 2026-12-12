package by.findsport.repository;

import by.findsport.domain.Provider;
import java.util.List;
import java.util.Optional;
import org.springframework.data.jpa.repository.EntityGraph;
import org.springframework.data.jpa.repository.JpaRepository;

public interface ProviderRepository extends JpaRepository<Provider, Long> {

    @EntityGraph(attributePaths = {"region", "sports"})
    List<Provider> findByOwnerIdOrderByIdDesc(Long ownerId);

    /** Профиль поставщика по владельцу и названию — поиск уже созданного профиля (генератор данных). */
    @EntityGraph(attributePaths = {"region", "sports"})
    Optional<Provider> findByOwnerIdAndNameRu(Long ownerId, String nameRu);

    @EntityGraph(attributePaths = {"owner", "region", "sports"})
    Optional<Provider> findWithDetailsById(Long id);
}
