package by.findsport.web.dto;

import by.findsport.domain.ProviderType;
import by.findsport.geo.BelarusOutline;
import by.findsport.web.validation.BelarusPhone;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.Set;

/**
 * Профиль организации или тренера (ТЗ п. 5.2, 4.10.6).
 */
public record ProviderProfileRequest(
        @NotNull ProviderType type,
        @NotNull @Valid LocalizedTitleInput name,
        @NotNull @Valid LocalizedTextInput description,
        @NotEmpty @Size(max = 20) Set<@NotNull Long> sportIds,
        @NotNull Long regionId,
        @Valid AddressDto address,
        @DecimalMin("51.0") @DecimalMax("56.5") BigDecimal latitude,
        @DecimalMin("23.0") @DecimalMax("33.5") BigDecimal longitude,
        @Valid LocalizedTextInput serviceArea,
        @NotNull @Valid LocalizedTextInput workingHours,
        @BelarusPhone String contactPhone,
        @Email @Size(max = 254) String contactEmail,
        boolean phonePublic,
        boolean emailPublic) {

    @AssertTrue(message = "Укажите адрес или территорию оказания услуг")
    public boolean isLocationPresent() {
        return address != null || serviceArea != null;
    }

    @AssertTrue(message = "Укажите обе координаты (широту и долготу) либо оставьте обе пустыми")
    public boolean isCoordinatesPairValid() {
        return (latitude == null) == (longitude == null);
    }

    @AssertTrue(message = "Точка на карте должна находиться на территории Беларуси")
    public boolean isCoordinatesInsideBelarus() {
        return latitude == null || longitude == null
                || BelarusOutline.contains(latitude.doubleValue(), longitude.doubleValue());
    }

    @AssertTrue(message = "Нельзя публиковать телефон, если он не указан")
    public boolean isPhonePublicAllowed() {
        return !phonePublic || (contactPhone != null && !contactPhone.isBlank());
    }

    @AssertTrue(message = "Нельзя публиковать e-mail, если он не указан")
    public boolean isEmailPublicAllowed() {
        return !emailPublic || (contactEmail != null && !contactEmail.isBlank());
    }

    @AssertTrue(message = "Укажите телефон или e-mail для связи")
    public boolean isContactPresent() {
        return (contactPhone != null && !contactPhone.isBlank()) || (contactEmail != null && !contactEmail.isBlank());
    }
}
