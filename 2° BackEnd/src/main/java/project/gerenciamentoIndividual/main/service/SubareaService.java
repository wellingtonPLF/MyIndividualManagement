package project.gerenciamentoIndividual.main.service;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import project.gerenciamentoIndividual.main.model.Janela;
import project.gerenciamentoIndividual.main.model.Subarea;
import project.gerenciamentoIndividual.main.repositories.SubareaRepository;

@Service
public class SubareaService {

   @Autowired
   private SubareaRepository subareaRepository;

   public List<Subarea> getSubareas() {
       return this.subareaRepository.findAll();
   }
   
   public Subarea getSubareaPorId(Long id) {
       return this.subareaRepository.findById(id).orElse(null);
   }
   
   public Janela getJanelaByIdSubarea(Long id) {
       return this.subareaRepository.getJanelaByIdSubarea(id);
   }

   @Transactional
   public Subarea inserirOuAtualizar(Subarea subarea) {
	   return this.subareaRepository.save(subarea);
   }
   
   @Transactional
   public void reordenar(List<Long> ids) {
	   for (int ordem = 0; ordem < ids.size(); ordem++) {
		   this.subareaRepository.atualizarOrdem(ids.get(ordem), ordem);
	   }
   }
   
   @Transactional
   public void atualizarEstilo(Long idsubarea, Integer estilo, String tipo) {
	   // For now projects cannot have classes (style 1).
	   boolean casual = "casual".equals(tipo) && estilo != null && (estilo == 1 || estilo == 2);
	   boolean projeto = "projeto".equals(tipo) && estilo != null && estilo == 2;
	   if (!casual && !projeto) {
		   throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
	   }
	   this.subareaRepository.atualizarEstilo(idsubarea, estilo, tipo);
   }
   
   public void apagar(Long idsubarea) {
	   this.subareaRepository.deleteById(idsubarea);
   }
}
