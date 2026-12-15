package by.findsport.repository;

import by.findsport.domain.Sport;
import java.util.Optional;
import org.springframework.data.jpa.repository.JpaRepository;

public interface SportRepository extends JpaRepository<Sport, Long> {

    Optional<Sport> findByCode(String code);

    boolean existsByCode(String code);
}
