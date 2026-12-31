package project.gerenciamentoIndividual.main.repositories;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import project.gerenciamentoIndividual.main.model.Atividade;
import project.gerenciamentoIndividual.main.model.Janela;
import project.gerenciamentoIndividual.main.model.Subarea;

public interface SubareaRepository extends JpaRepository<Subarea, Long> {

	public List<Subarea> findByNome(String nome);
	
	@Modifying
	@Query("UPDATE Subarea e SET e.ordem = ?2 WHERE e.idsubarea = ?1")
	void atualizarOrdem(Long idsubarea, Integer ordem);
	
	// Style 3 ("Do List") only comes from its template and cannot be changed.
	@Modifying
	@Query("UPDATE Subarea e SET e.estilo = ?2, e.tipo = ?3 WHERE e.idsubarea = ?1 AND e.estilo <> 3")
	void atualizarEstilo(Long idsubarea, Integer estilo, String tipo);
	
	@Query("SELECT s.janela FROM Subarea s WHERE s.idsubarea = ?1")
	Janela getJanelaByIdSubarea(Long id);
	
	//@Query("SELECT coalesce(max(s.idsubarea), 0) FROM Subarea s")
	//Long findMaxId();
}
