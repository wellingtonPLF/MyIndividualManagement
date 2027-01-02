package project.gerenciamentoIndividual.main.repositories;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import project.gerenciamentoIndividual.main.model.Coluna;

public interface ColunaRepository extends JpaRepository<Coluna, Long>{
	
	@Query("SELECT c FROM Coluna c WHERE c.projeto.idtask = ?1 ORDER BY c.ordem, c.idcoluna")
	List<Coluna> findByProjeto(Long idtask);
}
