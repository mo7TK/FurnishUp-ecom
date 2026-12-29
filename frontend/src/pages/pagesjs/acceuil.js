import Navbar from '../../components/componentjs/navbar';
import Slider2 from '../../components/componentjs/slider2'
import Categories from '../../components/componentjs/categories' 
import ListeProduits from '../../components/componentjs/listeProduit'
import Chatbot from '../../components/componentjs/Chatbot'
import React, { useEffect, useState } from "react";
import { getProduits } from "../../api"; 
import { FaCouch,FaBoxOpen  } from "react-icons/fa";
import "../pagescss/acceuil.css"

 const Acceuil=()=>{
  const [produits, setProduits] = useState([]);

  useEffect(() => {
    const fetchProduits = async () => {
      const data = await getProduits();
      setProduits(data);
    };
    fetchProduits();
  }, []);

    return(
        <div>
         <Navbar/>
         <Slider2/>
         <div className="titre-produits">
             <h3><FaCouch /> Categories</h3>
          </div>
         <Categories/>
         <div className="titre-produits">
             <h3><FaBoxOpen /> Nos produits</h3>
          </div>
         <ListeProduits produits={produits}/>
         <Chatbot />
        </div>
    );
}




export default Acceuil;