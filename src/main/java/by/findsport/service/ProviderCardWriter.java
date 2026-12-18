package by.findsport.service;

import by.findsport.domain.Address;
import by.findsport.domain.LocalizedText;
import by.findsport.domain.Provider;
import by.findsport.domain.Region;
import by.findsport.domain.Sport;
import by.findsport.service.command.ProviderCommand;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.Set;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

/**
 * Применение версии профиля поставщика к сущности.
 */
@Component
@RequiredArgsConstructor
class ProviderCardWriter {

    private final ReferenceResolver references;

    void apply(Provider provider, ProviderCommand command) {
        var region = references.region(command.regionId());
        requireDictionaryLocality(command, region);
        provider.setType(command.type());
        provider.setName(command.name());
        provider.setDescription(command.description());
        provider.setRegion(region);
        provider.setAddress(command.address());
        provider.setLatitude(command.latitude());
        provider.setLongitude(command.longitude());
        provider.setServiceArea(command.serviceArea());
        provider.setWorkingHours(command.workingHours());
        provider.setContactPhone(command.contactPhone());
        provider.setContactEmail(command.contactEmail());
        provider.setPhonePublic(command.phonePublic());
        provider.setEmailPublic(command.emailPublic());

        Set<Sport> sports = references.sports(command.sportIds());
        provider.getSports().retainAll(sports);
        provider.getSports().addAll(sports);
    }

    void validate(ProviderCommand command) {
        var region = references.region(command.regionId());
        requireDictionaryLocality(command, region);
        references.sports(command.sportIds());
    }

    /** Населенный пункт адреса — только из справочника (ТЗ п. 4.2.6, 4.4.6). */
    private void requireDictionaryLocality(ProviderCommand command, Region region) {
        if (command.address() != null) {
            references.locality(command.address().getLocality(), region);
        }
    }

    static boolean hasEssentialChanges(Provider provider, ProviderCommand command) {
        return !EssentialFields.of(provider).equals(EssentialFields.of(command));
    }

    private record EssentialFields(
            LocalizedText name,
            LocalizedText description,
            Long regionId,
            Address address,
            BigDecimal latitude,
            BigDecimal longitude,
            LocalizedText serviceArea) {

        static EssentialFields of(Provider provider) {
            return new EssentialFields(provider.getName(), provider.getDescription(),
                    provider.getRegion().getId(), provider.getAddress(),
                    scaleCoord(provider.getLatitude()), scaleCoord(provider.getLongitude()),
                    provider.getServiceArea());
        }

        static EssentialFields of(ProviderCommand command) {
            return new EssentialFields(command.name(), command.description(), command.regionId(), command.address(),
                    scaleCoord(command.latitude()), scaleCoord(command.longitude()), command.serviceArea());
        }

        private static BigDecimal scaleCoord(BigDecimal value) {
            return value == null ? null : value.setScale(6, RoundingMode.HALF_UP);
        }
    }
}
