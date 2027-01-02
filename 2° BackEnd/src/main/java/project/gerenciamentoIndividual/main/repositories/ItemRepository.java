package project.gerenciamentoIndividual.main.repositories;

import java.util.List;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import project.gerenciamentoIndividual.main.model.Item;

public interface ItemRepository extends JpaRepository<Item, Long>{
	
	@Query("SELECT i FROM Item i WHERE i.coluna.projeto.idtask = ?1 ORDER BY i.ordem, i.iditem")
	List<Item> findByProjeto(Long idtask);
}
