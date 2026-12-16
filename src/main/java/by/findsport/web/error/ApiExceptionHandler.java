package by.findsport.web.error;

import by.findsport.service.exception.ConflictException;
import by.findsport.service.exception.FieldRejectedException;
import by.findsport.service.exception.ForbiddenException;
import by.findsport.service.exception.InvalidReferenceException;
import by.findsport.service.exception.InvalidTokenException;
import by.findsport.service.exception.LoginRejectedException;
import by.findsport.service.exception.NotFoundException;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.MessageSource;
import org.springframework.context.MessageSourceResolvable;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.HttpStatusCode;
import org.springframework.http.ProblemDetail;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.orm.ObjectOptimisticLockingFailureException;
import org.springframework.validation.FieldError;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.MissingServletRequestParameterException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;
import org.springframework.web.context.request.WebRequest;
import org.springframework.web.method.annotation.HandlerMethodValidationException;
import org.springframework.web.method.annotation.MethodArgumentTypeMismatchException;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.servlet.mvc.method.annotation.ResponseEntityExceptionHandler;

/**
 * Единая структура ошибок API в формате RFC 7807 (ТЗ п. 4.4.1–4.4.2, 6.7).
 */
@Slf4j
@RestControllerAdvice
@RequiredArgsConstructor
public class ApiExceptionHandler extends ResponseEntityExceptionHandler {

    private final MessageSource messages;

    @Override
    protected ResponseEntity<Object> handleMethodArgumentNotValid(
            MethodArgumentNotValidException e, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        List<Map<String, String>> errors = e.getBindingResult().getAllErrors().stream()
                .map(error -> error instanceof FieldError fe
                        ? fe.isBindingFailure()
                                ? Map.of("field", fe.getField(), "message", "Некорректный формат значения")
                                : fieldError(fe.getField(), fe)
                        : fieldError(error.getObjectName(), error))
                .toList();
        return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY).body(validationProblem(errors, request.getLocale()));
    }

    @Override
    protected ResponseEntity<Object> handleHandlerMethodValidationException(
            HandlerMethodValidationException e, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        List<Map<String, String>> errors = e.getParameterValidationResults().stream()
                .flatMap(result -> result.getResolvableErrors().stream()
                        .map(error -> fieldError(result.getMethodParameter().getParameterName(), error)))
                .toList();
        return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY).body(validationProblem(errors, request.getLocale()));
    }

    @Override
    protected ResponseEntity<Object> handleHttpMessageNotReadable(
            HttpMessageNotReadableException e, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST,
                msg("error.bad_request.malformed", request.getLocale()));
        problem.setTitle(msg("error.bad_request.title", request.getLocale()));
        return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(problem);
    }

    @Override
    protected ResponseEntity<Object> handleMissingServletRequestParameter(
            MissingServletRequestParameterException e, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        return ResponseEntity.status(HttpStatus.UNPROCESSABLE_ENTITY).body(
                validationProblem(List.of(Map.of("field", e.getParameterName(),
                        "message", "Обязательный параметр отсутствует")), request.getLocale()));
    }

    @Override
    protected ResponseEntity<Object> handleMaxUploadSizeExceededException(
            MaxUploadSizeExceededException e, HttpHeaders headers, HttpStatusCode status, WebRequest request) {
        return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE)
                .body(ProblemDetail.forStatusAndDetail(HttpStatus.PAYLOAD_TOO_LARGE,
                        "Превышен допустимый размер загружаемого файла"));
    }

    @ExceptionHandler(MethodArgumentTypeMismatchException.class)
    public ProblemDetail handleTypeMismatch(MethodArgumentTypeMismatchException e, WebRequest request) {
        String field = e.getName() == null ? "parameter" : e.getName();
        return validationProblem(List.of(Map.of("field", field, "message", "Некорректный формат параметра")),
                request.getLocale());
    }

    @ExceptionHandler(InvalidReferenceException.class)
    public ProblemDetail handleInvalidReference(InvalidReferenceException e, WebRequest request) {
        return validationProblem(List.of(Map.of("field", safeField(e.getField()), "message", e.getMessage())),
                request.getLocale());
    }

    @ExceptionHandler(FieldRejectedException.class)
    public ProblemDetail handleFieldRejected(FieldRejectedException e, WebRequest request) {
        return validationProblem(List.of(Map.of("field", safeField(e.getField()), "message", e.getMessage())),
                request.getLocale());
    }

    @ExceptionHandler(InvalidParameterException.class)
    public ProblemDetail handleInvalidParameter(InvalidParameterException e, WebRequest request) {
        return validationProblem(List.of(Map.of("field", safeField(e.getField()), "message", e.getMessage())),
                request.getLocale());
    }

    @ExceptionHandler(LoginRejectedException.class)
    public ProblemDetail handleLoginRejected(LoginRejectedException e) {
        HttpStatus status = switch (e.getReason()) {
            case BAD_CREDENTIALS, MFA_REQUIRED -> HttpStatus.UNAUTHORIZED;
            case LOCKED -> HttpStatus.LOCKED;
            case EMAIL_NOT_VERIFIED, BLOCKED -> HttpStatus.FORBIDDEN;
        };
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(status, e.getMessage());
        problem.setTitle("Вход не выполнен");
        problem.setProperty("reason", e.getReason());
        if (e.getLockedUntil() != null) {
            problem.setProperty("lockedUntil", e.getLockedUntil());
        }
        return problem;
    }

    @ExceptionHandler(InvalidTokenException.class)
    public ProblemDetail handleInvalidToken(InvalidTokenException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, e.getMessage());
    }

    @ExceptionHandler(NotFoundException.class)
    public ProblemDetail handleNotFound(NotFoundException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
    }

    @ExceptionHandler(ForbiddenException.class)
    public ProblemDetail handleForbidden(ForbiddenException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.FORBIDDEN, e.getMessage());
    }

    @ExceptionHandler({ConflictException.class, IllegalStateException.class})
    public ProblemDetail handleConflict(RuntimeException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, e.getMessage());
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ProblemDetail handleIllegalArgument(IllegalArgumentException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.BAD_REQUEST, e.getMessage());
    }

    @ExceptionHandler(ObjectOptimisticLockingFailureException.class)
    public ProblemDetail handleOptimisticLock(ObjectOptimisticLockingFailureException e) {
        return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT,
                "Данные были изменены другим пользователем, обновите страницу и повторите действие");
    }

    @ExceptionHandler(DataIntegrityViolationException.class)
    public ProblemDetail handleIntegrity(DataIntegrityViolationException e, WebRequest request) {
        String raw = e.getMostSpecificCause().getMessage();
        log.warn("Нарушение ограничения целостности БД: {}", raw);
        String detail = msg("error.conflict.integrity", request.getLocale());
        if (raw != null) {
            String lower = raw.toLowerCase(Locale.ROOT);
            if (lower.contains("ux_users_email")) {
                detail = "Учетная запись с таким e-mail уже зарегистрирована";
            } else if (lower.contains("ux_event_review_user_event")) {
                detail = "Вы уже оставляли отзыв об этом мероприятии";
            } else if (lower.contains("ux_sport_code")) {
                detail = "Вид спорта с таким кодом уже существует";
            } else if (lower.contains("booking") && lower.contains("offer")) {
                detail = "Нельзя удалить тариф, на который уже поданы заявки участников";
            }
        }
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, detail);
        problem.setTitle(msg("error.conflict.title", request.getLocale()));
        return problem;
    }

    @ExceptionHandler(Exception.class)
    public ProblemDetail handleUnexpected(Exception e, WebRequest request) {
        log.error("Непредвиденная ошибка обработки запроса", e);
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.INTERNAL_SERVER_ERROR,
                msg("error.internal.detail", request.getLocale()));
        problem.setTitle(msg("error.internal.title", request.getLocale()));
        return problem;
    }

    private ProblemDetail validationProblem(List<Map<String, String>> errors, Locale locale) {
        ProblemDetail problem = ProblemDetail.forStatusAndDetail(HttpStatus.UNPROCESSABLE_ENTITY,
                msg("error.validation.detail", locale));
        problem.setTitle(msg("error.validation.title", locale));
        problem.setProperty("errors", errors);
        return problem;
    }

    private String msg(String code, Locale locale) {
        return messages.getMessage(code, null, code, locale == null ? Locale.of("ru") : locale);
    }

    private static String safeField(String field) {
        return field == null || field.isBlank() ? "request" : field;
    }

    private static Map<String, String> fieldError(String field, MessageSourceResolvable error) {
        String message = error.getDefaultMessage() == null ? "Некорректное значение" : error.getDefaultMessage();
        return Map.of("field", safeField(field), "message", message);
    }
}
