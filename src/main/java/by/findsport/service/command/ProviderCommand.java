package by.findsport.service.command;

import by.findsport.domain.Address;
import by.findsport.domain.BaseEntity;
import by.findsport.domain.LocalizedText;
import by.findsport.domain.Provider;
import by.findsport.domain.ProviderType;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Set;
import java.util.TreeSet;
import java.util.stream.Collectors;

/**
 * Сведения профиля организации или тренера (ТЗ п. 5.2, 4.10.6).
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record ProviderCommand(
        ProviderType type,
        LocalizedText name,
        LocalizedText description,
        Set<Long> sportIds,
        Long regionId,
        Address address,
        BigDecimal latitude,
        BigDecimal longitude,
        LocalizedText serviceArea,
        LocalizedText workingHours,
        String contactPhone,
        String contactEmail,
        boolean phonePublic,
        boolean emailPublic) {

    public static ProviderCommand of(Provider provider) {
        return new ProviderCommand(provider.getType(), provider.getName(), provider.getDescription(),
                provider.getSports().stream().map(BaseEntity::getId).collect(Collectors.toSet()),
                provider.getRegion().getId(), provider.getAddress(), provider.getLatitude(), provider.getLongitude(),
                provider.getServiceArea(), provider.getWorkingHours(), provider.getContactPhone(),
                provider.getContactEmail(), provider.isPhonePublic(), provider.isEmailPublic());
    }

    public ProviderCommand normalized() {
        return new ProviderCommand(type, name, description, new TreeSet<>(sportIds), regionId, address,
                scaleCoord(latitude), scaleCoord(longitude), serviceArea, workingHours, contactPhone, contactEmail,
                phonePublic, emailPublic);
    }

    private static BigDecimal scaleCoord(BigDecimal value) {
        return value == null ? null : value.setScale(6, RoundingMode.HALF_UP);
    }
}
