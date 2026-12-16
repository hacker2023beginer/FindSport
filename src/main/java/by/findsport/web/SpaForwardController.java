package by.findsport.web;

import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;

/**
 * Маршрутизация клиентского SPA-приложения React: все клиентские пути перенаправляются на {@code /index.html}.
 */
@Controller
public class SpaForwardController {

    private static final String CLIENT_SEGMENT =
            "(?!(?:api|actuator|swagger-ui|v3|assets|geo|css|js|error)$)[^\\.]+";

    @GetMapping({
            "/{path:" + CLIENT_SEGMENT + "}",
            "/{path:" + CLIENT_SEGMENT + "}/{sub:[^\\.]+}",
            "/{path:" + CLIENT_SEGMENT + "}/{sub:[^\\.]+}/{leaf:[^\\.]+}"
    })
    public String forward() {
        return "forward:/index.html";
    }
}
