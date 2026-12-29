package br.uerj.connect.config

import org.springframework.beans.factory.annotation.Value
import org.springframework.context.annotation.Configuration
import org.springframework.web.servlet.config.annotation.ResourceHandlerRegistry
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer
import java.nio.file.Files
import java.nio.file.Paths

@Configuration
class WebConfig(
    @Value("\${app.upload.dir:uploads}")
    private val uploadDir: String
) : WebMvcConfigurer {

    override fun addResourceHandlers(registry: ResourceHandlerRegistry) {
        val diretorio = Paths.get(uploadDir, "perfis").toAbsolutePath().normalize()
        Files.createDirectories(diretorio)

        val locationUri = diretorio.toUri().toString().let {
            if (it.endsWith("/")) it else "$it/"
        }

        // Só as imagens de perfil são públicas; os materiais são baixados pela API, com login
        registry.addResourceHandler("/uploads/perfis/**")
            .addResourceLocations(locationUri)
            .setCachePeriod(3600)
    }
}